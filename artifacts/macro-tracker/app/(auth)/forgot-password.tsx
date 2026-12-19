'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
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
import { authErrorCode, passwordResetErrorMessage } from '@/lib/auth-errors';
import { useColors } from '@/hooks/useColors';
import { PasswordInput } from '@/components/PasswordInput';

type Step = 'email' | 'code' | 'password';
const RESEND_SECONDS = 30;

export default function ForgotPasswordScreen() {
  useUiLanguage();
  const colors = useColors();
  const auth = authStyles(colors);
  const router = useRouter();
  const { signIn } = useSignIn();
  const { isSignedIn } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [emailAddress, setEmailAddress] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [codeExpired, setCodeExpired] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (isSignedIn) router.replace('/(tabs)');
  }, [isSignedIn, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    setNotice('');
    try {
      await task();
    } catch (error) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      }
      setMessage(passwordResetErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () => run(async () => {
    const identifier = emailAddress.trim();
    if (!/^\S+@\S+\.\S+$/.test(identifier)) {
      setMessage(tx('اكتب بريدًا إلكترونيًا صحيحًا.'));
      return;
    }
    const created = await signIn.create({ identifier });
    if (created.error) {
      setMessage(passwordResetErrorMessage(created.error));
      return;
    }
    const sent = await signIn.resetPasswordEmailCode.sendCode();
    if (sent.error) {
      setMessage(passwordResetErrorMessage(sent.error));
      return;
    }
    setCode('');
    setCodeExpired(false);
    setCooldown(RESEND_SECONDS);
    setStep('code');
    setNotice(tx('أرسلنا رمز إعادة التعيين إلى بريدك. تحقق من البريد غير المرغوب أيضًا.'));
  });

  const resendCode = () => run(async () => {
    const sent = await signIn.resetPasswordEmailCode.sendCode();
    if (sent.error) {
      setMessage(passwordResetErrorMessage(sent.error));
      return;
    }
    setCode('');
    setCodeExpired(false);
    setCooldown(RESEND_SECONDS);
    setNotice(tx('أرسلنا رمزًا جديدًا. استخدم أحدث رمز فقط.'));
  });

  const verifyCode = () => run(async () => {
    const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (error) {
      const errorCode = authErrorCode(error);
      if (errorCode === 'verification_expired' || errorCode === 'verification_failed' || errorCode === 'too_many_attempts') {
        setCodeExpired(true);
        setCooldown(0);
      }
      setMessage(passwordResetErrorMessage(error));
      return;
    }
    if (signIn.status === 'needs_new_password') {
      setStep('password');
      return;
    }
    setMessage(tx('تعذر التحقق من الرمز. اطلب رمزًا جديدًا وحاول مجددًا.'));
  });

  const submitPassword = () => run(async () => {
    if (password.length < 8) {
      setMessage(tx('كلمة المرور قصيرة. استخدم 8 أحرف على الأقل.'));
      return;
    }
    if (password !== confirmPassword) {
      setMessage(tx('كلمتا المرور غير متطابقتين.'));
      return;
    }
    const { error } = await signIn.resetPasswordEmailCode.submitPassword({
      password,
      signOutOfOtherSessions: true,
    });
    if (error) {
      setMessage(passwordResetErrorMessage(error));
      return;
    }
    if (signIn.status === 'complete') {
      await signIn.finalize({
        navigate: async ({ session }) => {
          if (session?.currentTask) {
            setMessage(tx('تم تغيير كلمة المرور. أكمل خطوة التحقق المطلوبة ثم سجّل الدخول.'));
            return;
          }
          if (Platform.OS !== 'web') {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          }
          router.replace('/(tabs)');
        },
      });
      return;
    }
    if (signIn.status === 'needs_second_factor') {
      setNotice(tx('تم تغيير كلمة المرور. يتطلب حسابك تحققًا إضافيًا؛ سجّل الدخول بكلمتك الجديدة.'));
      router.replace('/sign-in');
      return;
    }
    setNotice(tx('تم تغيير كلمة المرور. سجّل الدخول بكلمتك الجديدة.'));
    router.replace('/sign-in');
  });

  const startOver = () => {
    signIn.reset();
    setStep('email');
    setCode('');
    setPassword('');
    setConfirmPassword('');
    setMessage('');
    setNotice('');
    setCodeExpired(false);
    setCooldown(0);
  };

  const titles: Record<Step, [string, string]> = {
    email: [tx('استعادة كلمة المرور'), tx('أدخل بريد حسابك وسنرسل لك رمزًا لتعيين كلمة مرور جديدة.')],
    code: [tx('أدخل الرمز'), tx('أرسلنا رمزًا إلى {0}.', emailAddress.trim())],
    password: [tx('كلمة مرور جديدة'), tx('اختر كلمة مرور جديدة من 8 أحرف على الأقل. سيُسجَّل خروج أجهزتك الأخرى.')],
  };

  const primaryDisabled = busy
    || (step === 'email' && !emailAddress.trim())
    || (step === 'code' && (!code.trim() || codeExpired))
    || (step === 'password' && (!password || !confirmPassword));
  const primaryLabel = step === 'email' ? tx('أرسل الرمز') : step === 'code' ? tx('تحقق من الرمز') : tx('احفظ كلمة المرور');
  const primaryAction = step === 'email' ? sendCode : step === 'code' ? verifyCode : submitPassword;

  return (
    <KeyboardAvoidingView style={logicalStyle(styles.flex)} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AccountAuthShell title={titles[step][0]} subtitle={titles[step][1]}>
        {step === 'email' ? (
          <View style={logicalStyle(auth.fieldGroup)}>
            <Text style={logicalStyle(auth.label)}>{tx('البريد الإلكتروني')}</Text>
            <TextInput
              accessibilityLabel={tx('البريد الإلكتروني')}
              style={logicalStyle([auth.input, styles.ltr])}
              value={emailAddress}
              onChangeText={setEmailAddress}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="name@example.com"
              placeholderTextColor={colors.mutedForeground}
              testID="reset-email"
            />
          </View>
        ) : null}

        {step === 'code' ? (
          <View style={logicalStyle(auth.fieldGroup)}>
            <Text style={logicalStyle(auth.label)}>{tx('رمز إعادة التعيين')}</Text>
            <TextInput
              accessibilityLabel={tx('رمز إعادة التعيين')}
              style={logicalStyle([auth.input, styles.codeInput])}
              value={code}
              onChangeText={(value) => setCode(value.replace(/\s/g, ''))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              textAlign="center"
              maxLength={8}
              editable={!codeExpired}
              testID="reset-code"
            />
          </View>
        ) : null}

        {step === 'password' ? (
          <>
            <View style={logicalStyle(auth.fieldGroup)}>
              <Text style={logicalStyle(auth.label)}>{tx('كلمة المرور الجديدة')}</Text>
              <PasswordInput
                accessibilityLabel={tx('كلمة المرور الجديدة')}
                style={logicalStyle(auth.input)}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                placeholderTextColor={colors.mutedForeground}
                testID="reset-password"
              />
            </View>
            <View style={logicalStyle(auth.fieldGroup)}>
              <Text style={logicalStyle(auth.label)}>{tx('تأكيد كلمة المرور')}</Text>
              <PasswordInput
                accessibilityLabel={tx('تأكيد كلمة المرور')}
                style={logicalStyle(auth.input)}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                placeholderTextColor={colors.mutedForeground}
                testID="reset-password-confirm"
              />
            </View>
          </>
        ) : null}

        {notice ? <Text style={logicalStyle(auth.helper)}>{notice}</Text> : null}
        {message ? <Text style={logicalStyle(auth.error)}>{message}</Text> : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => void primaryAction()}
          disabled={primaryDisabled}
          style={logicalStyle(({ pressed }) => [auth.button, primaryDisabled && styles.disabled, pressed && styles.pressed])}
          testID="reset-primary"
        >
          {busy ? <ActivityIndicator color={colors.primaryForeground} /> : <Text style={logicalStyle(auth.buttonText)}>{primaryLabel}</Text>}
        </Pressable>

        {step === 'code' ? (
          <View style={logicalStyle(styles.row)}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void resendCode()}
              disabled={busy || cooldown > 0}
              style={logicalStyle([styles.inline, (busy || cooldown > 0) && styles.disabled])}
              testID="reset-resend"
            >
              <Text style={logicalStyle(auth.linkAction)}>
                {cooldown > 0 ? tx('إعادة الإرسال بعد {0} ث', cooldown) : tx('إعادة إرسال الرمز')}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={startOver} disabled={busy} style={logicalStyle(styles.inline)}>
              <Text style={logicalStyle(auth.linkText)}>{tx('تغيير البريد')}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={logicalStyle(auth.linkRow)}>
          <Text style={logicalStyle(auth.linkText)}>{tx('تذكرت كلمة المرور؟')}</Text>
          <Link href="/sign-in" asChild>
            <Pressable>
              <Text style={logicalStyle(auth.linkAction)}>{tx('سجّل الدخول')}</Text>
            </Pressable>
          </Link>
        </View>
      </AccountAuthShell>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  codeInput: { letterSpacing: 5, fontSize: 20, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  row: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  inline: { paddingVertical: 5 },
});
