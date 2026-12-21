'use no memo';
import { useResendCooldown } from '@/hooks/useResendCooldown';
import { tx, useUiLanguage, useI18n, logicalStyle } from '@/lib/i18n';
import React, { useCallback, useEffect, useState } from 'react';
import { Feather } from '@/components/SafeFeather';
import { useAuth, useSignIn } from '@clerk/expo';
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
import { PasswordInput } from '@/components/PasswordInput';
import { useSocialSSO } from '@/hooks/useGoogleSSO';

export default function SignInScreen() {
  useUiLanguage();
  const i18n = useI18n();
  const colors = useColors();
  const auth = authStyles(colors);
  const router = useRouter();
  const { signIn, errors, fetchStatus } = useSignIn();
  const { isSignedIn } = useAuth();
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [message, setMessage] = useState('');
  const {
    googleBusy,
    appleBusy,
    startGoogleAuth: signInWithGoogle,
    startAppleAuth: signInWithApple,
  } = useSocialSSO({
    flowName: 'sign-in',
    onMessage: setMessage,
    incompleteTaskMessage: 'أكمل خطوة التحقق المطلوبة ثم حاول تسجيل الدخول مجددًا.',
  });
  const busy = fetchStatus === 'fetching';
  const anyBusy = busy || googleBusy || appleBusy;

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
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        }
        router.replace('/(tabs)');
      },
    });
  }, [router, signIn]);

  const resend = useResendCooldown();
  const resendCode = async () => {
    setMessage('');
    resend.start();
    const { error } = await signIn.mfa.sendEmailCode();
    setMessage(error ? authRequestErrorMessage(error) : tx('تم إرسال رمز جديد إلى بريدك.'));
  };

  const submitPassword = async () => {
    setMessage('');
    const { error } = await signIn.password({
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
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      }
      setMessage(authRequestErrorMessage(error));
      return;
    }
    if (signIn.status === 'complete') await finishSignIn();
  };

  const awaitingCode = signIn.status === 'needs_client_trust';
  const submitDisabled = anyBusy
    || (!awaitingCode && (!emailAddress.trim() || !password))
    || (awaitingCode && !verificationCode.trim());

  return (
    <KeyboardAvoidingView
      style={logicalStyle(styles.flex)}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AccountAuthShell
        title={awaitingCode ? tx('تحقق من هويتك') : tx('مرحبًا بعودتك')}
        subtitle={awaitingCode
          ? tx('أدخل الرمز الذي أرسلناه إلى بريدك الإلكتروني.')
          : tx('خطوتك اليوم تصنع فرق بكرة — أهلاً بك من جديد')}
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
                autoComplete="password"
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
          disabled={submitDisabled}
          style={logicalStyle(({ pressed }) => [
            auth.button,
            submitDisabled && auth.disabledButton,
            pressed && styles.pressed,
          ])}
        >
          {busy ? <ActivityIndicator color={colors.primaryForeground} /> : (
            <Text style={logicalStyle([auth.buttonText, submitDisabled && auth.disabledButtonText])}>{awaitingCode ? tx('تأكيد الرمز') : tx('تسجيل الدخول')}</Text>
          )}
        </Pressable>

        {!awaitingCode ? (
          <>
            <Text style={logicalStyle(auth.separator)}>{tx('أو')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={signInWithGoogle}
              disabled={anyBusy}
              style={logicalStyle(({ pressed }) => [auth.secondaryButton, pressed && styles.pressed])}
            >
              {googleBusy ? <ActivityIndicator color={colors.foreground} /> : <Feather name="globe" size={17} color={colors.foreground} />}
              <Text style={logicalStyle(auth.secondaryButtonText)}>{tx('المتابعة باستخدام Google')}</Text>
            </Pressable>
            {Platform.OS === 'ios' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={i18n.t('auth.appleSignIn')}
                testID="apple-auth-button"
                onPress={signInWithApple}
                disabled={anyBusy}
                style={logicalStyle(({ pressed }) => [
                  auth.secondaryButton,
                  { backgroundColor: colors.foreground, borderColor: colors.foreground },
                  pressed && styles.pressed,
                ])}
              >
                {appleBusy ? <ActivityIndicator color={colors.background} /> : null}
                <Text style={logicalStyle([auth.secondaryButtonText, { color: colors.background }])}>
                  {i18n.t('auth.appleSignIn')}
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
  emailInput: { textAlign: 'left', writingDirection: 'ltr' },
  codeInput: { letterSpacing: 5, fontSize: 20, fontWeight: '800' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  resend: { alignSelf: 'center', paddingVertical: 5 },
  forgot: { alignSelf: 'flex-end', paddingVertical: 2 },
});
