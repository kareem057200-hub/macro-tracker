'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { useCallback, useEffect, useState } from 'react';
import { Feather } from '@/components/SafeFeather';
import { useAuth, useSignIn, useSSO } from '@clerk/expo';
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

WebBrowser.maybeCompleteAuthSession();

function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync().catch(() => undefined);
    return () => {
      void WebBrowser.coolDownAsync().catch(() => undefined);
    };
  }, []);
}

export default function SignInScreen() {
  useWarmUpBrowser();
  useUiLanguage();
  const colors = useColors();
  const auth = authStyles(colors);
  const router = useRouter();
  const { signIn, errors, fetchStatus } = useSignIn();
  const { isSignedIn } = useAuth();
  const { startSSOFlow } = useSSO();
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [message, setMessage] = useState('');
  const busy = fetchStatus === 'fetching' || googleBusy;

  useEffect(() => {
    if (isSignedIn) router.replace('/(tabs)');
  }, [isSignedIn, router]);

  const finishSignIn = useCallback(async () => {
    await signIn.finalize({
      navigate: async ({ session }) => {
        if (session?.currentTask) {
          setMessage(tx('أكمل خطوة التحقق المطلوبة ثم حاول تسجيل الدخول مجددًا.'));
          return;
        }
        router.replace('/(tabs)');
      },
    });
  }, [router, signIn]);

  const submitPassword = async () => {
    setMessage('');
    const { error } = await signIn.password({
      emailAddress: emailAddress.trim(),
      password,
    });
    if (error) {
      setMessage(authRequestErrorMessage(error));
      return;
    }
    if (signIn.status === 'complete') {
      await finishSignIn();
      return;
    }
    if (signIn.status === 'needs_client_trust') {
      const emailCodeFactor = signIn.supportedSecondFactors.find(
        (factor) => factor.strategy === 'email_code',
      );
      if (emailCodeFactor) {
        const { error: codeError } = await signIn.mfa.sendEmailCode();
        if (codeError) setMessage(authRequestErrorMessage(codeError));
      }
      return;
    }
    if (signIn.status === 'needs_second_factor') {
      setMessage(tx('يتطلب الحساب تحققًا إضافيًا غير متاح في هذه الشاشة.'));
    }
  };

  const verifyEmailCode = async () => {
    const { error } = await signIn.mfa.verifyEmailCode({ code: verificationCode.trim() });
    if (error) {
      setMessage(authRequestErrorMessage(error));
      return;
    }
    if (signIn.status === 'complete') await finishSignIn();
  };

  const signInWithGoogle = async () => {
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
              setMessage(tx('أكمل خطوة التحقق المطلوبة ثم حاول تسجيل الدخول مجددًا.'));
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
      console.info('[Google auth] sign-in flow failed', { stage: failureStage, diagnosticCode });
      setMessage(googleAuthDiagnosticMessage(failureStage, diagnosticCode));
    } finally {
      setGoogleBusy(false);
    }
  };

  const awaitingCode = signIn.status === 'needs_client_trust';

  return (
    <KeyboardAvoidingView
      style={logicalStyle(styles.flex)}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AccountAuthShell
        title={awaitingCode ? tx('تحقق من هويتك') : tx('مرحبًا بعودتك')}
        subtitle={awaitingCode
          ? tx('أدخل الرمز الذي أرسلناه إلى بريدك الإلكتروني.')
          : tx('سجّل الدخول لتستعيد سجلك وأهدافك على هذا الجهاز.')}
      >
        {awaitingCode ? (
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
                autoComplete="password"
                secureTextEntry
                textContentType="password"
                placeholder={tx('أدخل كلمة المرور')}
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
            <Link href="/forgot-password" asChild>
              <Pressable accessibilityRole="link" style={logicalStyle(styles.forgot)} testID="forgot-password-link">
                <Text style={logicalStyle(auth.linkAction)}>{tx('نسيت كلمة المرور؟')}</Text>
              </Pressable>
            </Link>
          </>
        )}

        {message ? <Text style={logicalStyle(auth.error)}>{message}</Text> : null}
        {!awaitingCode && errors.fields.identifier?.message ? (
          <Text style={logicalStyle(auth.error)}>{authRequestErrorMessage(errors.fields.identifier)}</Text>
        ) : null}
        {!awaitingCode && errors.fields.password?.message ? (
          <Text style={logicalStyle(auth.error)}>{authRequestErrorMessage(errors.fields.password)}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={awaitingCode ? verifyEmailCode : submitPassword}
          disabled={busy || (!awaitingCode && (!emailAddress.trim() || !password)) || (awaitingCode && !verificationCode.trim())}
          style={logicalStyle(({ pressed }) => [
            auth.button,
            (busy || (!awaitingCode && (!emailAddress.trim() || !password)) || (awaitingCode && !verificationCode.trim())) && styles.disabled,
            pressed && styles.pressed,
          ])}
        >
          {busy ? <ActivityIndicator color={colors.primaryForeground} /> : (
            <Text style={logicalStyle(auth.buttonText)}>{awaitingCode ? tx('تأكيد الرمز') : tx('تسجيل الدخول')}</Text>
          )}
        </Pressable>

        {!awaitingCode ? (
          <>
            <Text style={logicalStyle(auth.separator)}>{tx('أو')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={signInWithGoogle}
              disabled={busy}
              style={logicalStyle(({ pressed }) => [auth.secondaryButton, pressed && styles.pressed])}
            >
              {googleBusy ? <ActivityIndicator color={colors.foreground} /> : <Feather name="globe" size={17} color={colors.foreground} />}
              <Text style={logicalStyle(auth.secondaryButtonText)}>{tx('المتابعة باستخدام Google')}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => signIn.mfa.sendEmailCode()}
            style={logicalStyle(styles.resend)}
          >
            <Text style={logicalStyle(auth.linkAction)}>{tx('إعادة إرسال الرمز')}</Text>
          </Pressable>
        )}

        <View style={logicalStyle(auth.linkRow)}>
          <Text style={logicalStyle(auth.linkText)}>{tx('ما عندك حساب؟')}</Text>
          <Link href="/sign-up" asChild>
            <Pressable>
              <Text style={logicalStyle(auth.linkAction)}>{tx('أنشئ حسابًا')}</Text>
            </Pressable>
          </Link>
        </View>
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
  forgot: { alignSelf: 'flex-end', paddingVertical: 2 },
});
