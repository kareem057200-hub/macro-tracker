'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth, useSignUp, useSSO } from '@clerk/expo';
import * as WebBrowser from 'expo-web-browser';
import { Link, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AccountAuthShell, authStyles } from '@/components/AccountAuthShell';
import {
  authRequestErrorMessage,
  googleAuthDiagnosticCode,
  googleAuthDiagnosticMessage,
  googleAuthResultDiagnostic,
  type GoogleAuthFailureStage,
} from '@/lib/auth-errors';
import { googleAuthFeedback, googleRedirectUri } from '@/lib/google-auth';
import { useColors } from '@/hooks/useColors';
import { useMacro } from '@/context/MacroContext';
import { ONBOARDING_PROFILE_DRAFT_KEY, type OnboardingProfileDraft } from '@/lib/onboarding-profile-transfer';

WebBrowser.maybeCompleteAuthSession();

export default function SignUpScreen() {
  useUiLanguage();
  const colors = useColors();
  const auth = authStyles(colors);
  const router = useRouter();
  const { signUp, errors, fetchStatus } = useSignUp();
  const { isSignedIn } = useAuth();
  const { startSSOFlow } = useSSO();
  const { personalProfile, goals, weightLogs, ready: macroReady } = useMacro();
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [message, setMessage] = useState('');
  const busy = fetchStatus === 'fetching' || googleBusy;

  useEffect(() => {
    if (isSignedIn) router.replace('/(tabs)');
  }, [isSignedIn, router]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

  const finalizeSignUp = async () => {
    await signUp.finalize({
      navigate: async ({ session }) => {
        if (session?.currentTask) {
          setMessage(tx('أكمل خطوة التحقق المطلوبة ثم سجّل الدخول.'));
          return;
        }
        router.replace('/(tabs)');
      },
    });
  };

  const stageHealthProfileForAccount = async (targetEmail: string) => {
    if (isSignedIn || !macroReady || !personalProfile || !targetEmail.trim()) return;
    const startingWeight = [...weightLogs]
      .sort((a, b) => b.date.localeCompare(a.date))
      .find((entry) => entry.kilograms === personalProfile.currentWeightKg) ?? null;
    const draft: OnboardingProfileDraft = {
      emailAddress: targetEmail.trim().toLowerCase(),
      personalProfile,
      goals,
      startingWeight,
    };
    await AsyncStorage.setItem(ONBOARDING_PROFILE_DRAFT_KEY, JSON.stringify(draft));
  };

  const submitSignUp = async () => {
    setMessage('');
    const { error } = await signUp.password({
      emailAddress: emailAddress.trim(),
      password,
    });
    if (error) {
      setMessage(authRequestErrorMessage(error));
      return;
    }
    try {
      await stageHealthProfileForAccount(emailAddress);
    } catch {
      setMessage(tx('تعذر حفظ بيانات ملفك قبل التسجيل. أعد المحاولة قبل متابعة إنشاء الحساب.'));
      return;
    }
    const { error: verificationError } = await signUp.verifications.sendEmailCode();
    if (verificationError) {
      setMessage(authRequestErrorMessage(verificationError));
      return;
    }
    setVerificationSent(true);
  };

  const verifyEmail = async () => {
    const { error } = await signUp.verifications.verifyEmailCode({
      code: verificationCode.trim(),
    });
    if (error) {
      setMessage(authRequestErrorMessage(error));
      return;
    }
    if (signUp.status === 'complete') await finalizeSignUp();
  };

  const signUpWithGoogle = async () => {
    setGoogleBusy(true);
    setMessage('');
    let failureStage: GoogleAuthFailureStage = 'oauth_flow';
    try {
      const result = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl: googleRedirectUri(),
      });
      const { createdSessionId, setActive } = result;
      if (createdSessionId && setActive) {
        failureStage = 'session_activation';
        await setActive({
          session: createdSessionId,
          navigate: async ({ session }) => {
            if (session?.currentTask) {
              setMessage(tx('أكمل خطوة التحقق المطلوبة ثم سجّل الدخول.'));
              return;
            }
            router.replace('/(tabs)');
          },
        });
      } else {
        const diagnostic = googleAuthResultDiagnostic(result);
        console.info('[Google auth]', {
          stage: diagnostic.stage,
          diagnosticCode: diagnostic.code,
          browserResult: result.authSessionResult?.type ?? 'not_started',
          signInStatus: result.signIn?.status,
          signUpStatus: result.signUp?.status,
        });
        setMessage(googleAuthFeedback(result));
      }
    } catch (error) {
      const diagnosticCode = googleAuthDiagnosticCode(error);
      console.info('[Google auth] sign-up flow failed', { stage: failureStage, diagnosticCode });
      setMessage(googleAuthDiagnosticMessage(failureStage, diagnosticCode));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={logicalStyle(styles.flex)}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AccountAuthShell
        title={verificationSent ? tx('تأكيد بريدك الإلكتروني') : tx('أنشئ حسابك')}
        subtitle={verificationSent
          ? tx('أرسلنا رمز تحقق إلى بريدك الإلكتروني. أدخله لإكمال إنشاء الحساب.')
          : tx('احفظ وجباتك ووزنك وأهدافك لتستعيدها عند تغيير الجهاز.')}
      >
        {verificationSent ? (
          <View style={logicalStyle(auth.fieldGroup)}>
            <Text style={logicalStyle(auth.label)}>{tx('رمز التحقق')}</Text>
            <TextInput
              accessibilityLabel={tx('رمز التحقق')}
              style={logicalStyle([auth.input, styles.codeInput])}
              value={verificationCode}
              onChangeText={setVerificationCode}
              keyboardType="number-pad"
              textAlign="center"
              maxLength={8}
            />
          </View>
        ) : (
          <>
            <View style={logicalStyle(auth.fieldGroup)}>
              <Text style={logicalStyle(auth.label)}>{tx('البريد الإلكتروني')}</Text>
              <TextInput
                accessibilityLabel={tx('البريد الإلكتروني')}
                style={logicalStyle([auth.input, styles.emailInput])}
                value={emailAddress}
                onChangeText={setEmailAddress}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                placeholder="name@example.com"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
            <View style={logicalStyle(auth.fieldGroup)}>
              <Text style={logicalStyle(auth.label)}>{tx('كلمة المرور')}</Text>
              <TextInput
                accessibilityLabel={tx('كلمة المرور')}
                style={logicalStyle(auth.input)}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                secureTextEntry
                textContentType="newPassword"
                placeholder={tx('أنشئ كلمة مرور')}
                placeholderTextColor={colors.mutedForeground}
              />
              <Text style={logicalStyle(auth.helper)}>{tx('ستحتاج إلى تأكيد بريدك قبل استخدام الحساب.')}</Text>
            </View>
          </>
        )}

        {message ? <Text style={logicalStyle(auth.error)}>{message}</Text> : null}
        {!verificationSent && errors.fields.emailAddress?.message ? (
          <Text style={logicalStyle(auth.error)}>{authRequestErrorMessage(errors.fields.emailAddress)}</Text>
        ) : null}
        {!verificationSent && errors.fields.password?.message ? (
          <Text style={logicalStyle(auth.error)}>{authRequestErrorMessage(errors.fields.password)}</Text>
        ) : null}
        {verificationSent && errors.fields.code?.message ? (
          <Text style={logicalStyle(auth.error)}>{authRequestErrorMessage(errors.fields.code)}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={verificationSent ? verifyEmail : submitSignUp}
          disabled={busy || (verificationSent ? !verificationCode.trim() : (!emailAddress.trim() || !password))}
          style={logicalStyle(({ pressed }) => [
            auth.button,
            (busy || (verificationSent ? !verificationCode.trim() : (!emailAddress.trim() || !password))) && styles.disabled,
            pressed && styles.pressed,
          ])}
        >
          {busy ? <ActivityIndicator color={colors.primaryForeground} /> : (
            <Text style={logicalStyle(auth.buttonText)}>{verificationSent ? tx('تأكيد وإنشاء الحساب') : tx('إنشاء الحساب')}</Text>
          )}
        </Pressable>

        {!verificationSent ? (
          <>
            <Text style={logicalStyle(auth.separator)}>{tx('أو')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={signUpWithGoogle}
              disabled={busy}
              style={logicalStyle(({ pressed }) => [auth.secondaryButton, pressed && styles.pressed])}
            >
              {googleBusy ? <ActivityIndicator color={colors.foreground} /> : <Feather name="globe" size={17} color={colors.foreground} />}
              <Text style={logicalStyle(auth.secondaryButtonText)}>{tx('التسجيل باستخدام Google')}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => signUp.verifications.sendEmailCode()}
            style={logicalStyle(styles.resend)}
          >
            <Text style={logicalStyle(auth.linkAction)}>{tx('إعادة إرسال الرمز')}</Text>
          </Pressable>
        )}

        <View style={logicalStyle(auth.linkRow)}>
          <Text style={logicalStyle(auth.linkText)}>{tx('لديك حساب؟')}</Text>
          <Link href="/sign-in" asChild>
            <Pressable>
              <Text style={logicalStyle(auth.linkAction)}>{tx('تسجيل الدخول')}</Text>
            </Pressable>
          </Link>
        </View>

        <View nativeID="clerk-captcha" />
      </AccountAuthShell>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  emailInput: { textAlign: 'left' },
  codeInput: { letterSpacing: 5, fontSize: 20, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  resend: { alignSelf: 'center', paddingVertical: 5 },
});
