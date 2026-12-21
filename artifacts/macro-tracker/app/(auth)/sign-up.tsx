'use no memo';
import { LegalLinks } from '@/components/LegalLinks';
import { useResendCooldown } from '@/hooks/useResendCooldown';
import { tx, useUiLanguage, useI18n, logicalStyle } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth, useSignUp } from '@clerk/expo';
import { Link, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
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
import { authRequestErrorMessage } from '@/lib/auth-errors';
import { useColors } from '@/hooks/useColors';
import { useMacro } from '@/context/MacroContext';
import { ONBOARDING_PROFILE_DRAFT_KEY, type OnboardingProfileDraft } from '@/lib/onboarding-profile-transfer';
import { PasswordInput } from '@/components/PasswordInput';
import { useSocialSSO } from '@/hooks/useGoogleSSO';

export default function SignUpScreen() {
  useUiLanguage();
  const i18n = useI18n();
  const colors = useColors();
  const auth = authStyles(colors);
  const router = useRouter();
  const { signUp, errors, fetchStatus } = useSignUp();
  const { isSignedIn } = useAuth();
  const { personalProfile, goals, weightLogs, ready: macroReady } = useMacro();
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [message, setMessage] = useState('');
  const {
    googleBusy,
    appleBusy,
    startGoogleAuth: signUpWithGoogle,
    startAppleAuth: signUpWithApple,
  } = useSocialSSO({
    flowName: 'sign-up',
    onMessage: setMessage,
    incompleteTaskMessage: 'أكمل خطوة التحقق المطلوبة ثم سجّل الدخول.',
  });
  const busy = fetchStatus === 'fetching';
  const anyBusy = busy || googleBusy || appleBusy;

  useEffect(() => {
    if (isSignedIn) router.replace('/(tabs)');
  }, [isSignedIn, router]);

  const finalizeSignUp = async () => {
    await signUp.finalize({
      navigate: async ({ session }) => {
        if (session?.currentTask) {
          setMessage(tx('أكمل خطوة التحقق المطلوبة ثم سجّل الدخول.'));
          return;
        }
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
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

  const resend = useResendCooldown();
  const resendCode = async () => {
    setMessage('');
    resend.start();
    const { error } = await signUp.verifications.sendEmailCode();
    setMessage(error ? authRequestErrorMessage(error) : tx('تم إرسال رمز جديد إلى بريدك.'));
  };

  const submitSignUp = async () => {
    setMessage('');
    const { error } = await signUp.password({
      emailAddress: emailAddress.trim(),
      password,
    });
    if (error) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      }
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
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      }
      setMessage(authRequestErrorMessage(error));
      return;
    }
    if (signUp.status === 'complete') await finalizeSignUp();
  };

  const submitDisabled = anyBusy || (verificationSent ? !verificationCode.trim() : (!emailAddress.trim() || !password));

  return (
    <KeyboardAvoidingView
      style={logicalStyle(styles.flex)}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AccountAuthShell
        title={verificationSent ? tx('تأكيد بريدك الإلكتروني') : tx('أنشئ حسابك')}
        subtitle={verificationSent
          ? tx('أرسلنا رمز تحقق إلى بريدك الإلكتروني. أدخله لإكمال إنشاء الحساب.')
          : tx('ابدأ رحلتك بخطوة بسيطة، وتابع تقدمك كل يوم بثقة')}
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
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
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
              <PasswordInput
                accessibilityLabel={tx('كلمة المرور')}
                style={logicalStyle(auth.input)}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                autoComplete="new-password"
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
          disabled={submitDisabled}
          style={logicalStyle(({ pressed }) => [
            auth.button,
            submitDisabled && auth.disabledButton,
            pressed && styles.pressed,
          ])}
        >
          {busy ? <ActivityIndicator color={colors.primaryForeground} /> : (
            <Text style={logicalStyle([auth.buttonText, submitDisabled && auth.disabledButtonText])}>{verificationSent ? tx('تأكيد وإنشاء الحساب') : tx('إنشاء الحساب')}</Text>
          )}
        </Pressable>

        {!verificationSent ? (
          <>
            <Text style={logicalStyle(auth.separator)}>{tx('أو')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={signUpWithGoogle}
              disabled={anyBusy}
              style={logicalStyle(({ pressed }) => [auth.secondaryButton, pressed && styles.pressed])}
            >
              {googleBusy ? <ActivityIndicator color={colors.foreground} /> : <Feather name="globe" size={17} color={colors.foreground} />}
              <Text style={logicalStyle(auth.secondaryButtonText)}>{tx('التسجيل باستخدام Google')}</Text>
            </Pressable>
            {Platform.OS === 'ios' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={i18n.t('auth.appleSignUp')}
                testID="apple-auth-button"
                onPress={signUpWithApple}
                disabled={anyBusy}
                style={logicalStyle(({ pressed }) => [
                  auth.secondaryButton,
                  { backgroundColor: colors.foreground, borderColor: colors.foreground },
                  pressed && styles.pressed,
                ])}
              >
                {appleBusy ? <ActivityIndicator color={colors.background} /> : null}
                <Text style={logicalStyle([auth.secondaryButtonText, { color: colors.background }])}>
                  {i18n.t('auth.appleSignUp')}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              testID="continue-as-guest-button"
              onPress={() => router.replace('/(tabs)')}
              disabled={anyBusy}
              style={logicalStyle(({ pressed }) => [auth.guestButton, pressed && styles.pressed])}
            >
              <Text style={logicalStyle(auth.guestButtonText)}>{tx('جرّب التطبيق مجانًا وابدأ أول خطوة')}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => { void resendCode(); }}
            disabled={resend.left > 0}
            style={logicalStyle(styles.resend)}
          >
            <Text style={logicalStyle(auth.linkAction)}>{resend.left > 0 ? tx('إعادة الإرسال بعد {0} ثانية', resend.left) : tx('إعادة إرسال الرمز')}</Text>
          </Pressable>
        )}

        <LegalLinks />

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
  emailInput: { textAlign: 'left', writingDirection: 'ltr' },
  codeInput: { letterSpacing: 5, fontSize: 20, fontWeight: '800' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  resend: { alignSelf: 'center', paddingVertical: 5 },
});
