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
import { googleAuthFeedback, googleRedirectUri } from '@/lib/google-auth';

WebBrowser.maybeCompleteAuthSession();

export default function SignInScreen() {
  useUiLanguage();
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

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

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
      setMessage(error.message || tx('تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.'));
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
      if (emailCodeFactor) await signIn.mfa.sendEmailCode();
      return;
    }
    if (signIn.status === 'needs_second_factor') {
      setMessage(tx('يتطلب الحساب تحققًا إضافيًا غير متاح في هذه الشاشة.'));
    }
  };

  const verifyEmailCode = async () => {
    const { error } = await signIn.mfa.verifyEmailCode({ code: verificationCode.trim() });
    if (error) {
      setMessage(error.message || tx('رمز التحقق غير صحيح.'));
      return;
    }
    if (signIn.status === 'complete') await finishSignIn();
  };

  const signInWithGoogle = async () => {
    setGoogleBusy(true);
    setMessage('');
    try {
      const result = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl: googleRedirectUri('sign-in'),
      });
      const { createdSessionId, setActive } = result;
      if (createdSessionId && setActive) {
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
        console.info('[Google auth]', {
          browserResult: result.authSessionResult?.type ?? 'not_started',
          signInStatus: result.signIn?.status,
          signUpStatus: result.signUp?.status,
        });
        setMessage(googleAuthFeedback(result));
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : tx('تعذر تسجيل الدخول عبر Google.'));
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
          <View style={logicalStyle(authStyles.fieldGroup)}>
            <Text style={logicalStyle(authStyles.label)}>{tx('رمز التحقق')}</Text>
            <TextInput
              accessibilityLabel={tx('رمز التحقق')}
              style={logicalStyle([authStyles.input, styles.codeInput])}
              value={verificationCode}
              onChangeText={setVerificationCode}
              keyboardType="number-pad"
              textAlign="center"
              maxLength={8}
            />
          </View>
        ) : (
          <>
            <View style={logicalStyle(authStyles.fieldGroup)}>
              <Text style={logicalStyle(authStyles.label)}>{tx('البريد الإلكتروني')}</Text>
              <TextInput
                accessibilityLabel={tx('البريد الإلكتروني')}
                style={logicalStyle([authStyles.input, styles.emailInput])}
                value={emailAddress}
                onChangeText={setEmailAddress}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                placeholder="name@example.com"
                placeholderTextColor="#9AA49B"
              />
            </View>
            <View style={logicalStyle(authStyles.fieldGroup)}>
              <Text style={logicalStyle(authStyles.label)}>{tx('كلمة المرور')}</Text>
              <TextInput
                accessibilityLabel={tx('كلمة المرور')}
                style={logicalStyle(authStyles.input)}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                autoComplete="password"
                secureTextEntry
                textContentType="password"
                placeholder={tx('أدخل كلمة المرور')}
                placeholderTextColor="#9AA49B"
              />
            </View>
            <Link href="/forgot-password" asChild>
              <Pressable accessibilityRole="link" style={logicalStyle(styles.forgot)} testID="forgot-password-link">
                <Text style={logicalStyle(authStyles.linkAction)}>{tx('نسيت كلمة المرور؟')}</Text>
              </Pressable>
            </Link>
          </>
        )}

        {message ? <Text style={logicalStyle(authStyles.error)}>{message}</Text> : null}
        {!awaitingCode && errors.fields.identifier?.message ? (
          <Text style={logicalStyle(authStyles.error)}>{errors.fields.identifier.message}</Text>
        ) : null}
        {!awaitingCode && errors.fields.password?.message ? (
          <Text style={logicalStyle(authStyles.error)}>{errors.fields.password.message}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={awaitingCode ? verifyEmailCode : submitPassword}
          disabled={busy || (!awaitingCode && (!emailAddress.trim() || !password)) || (awaitingCode && !verificationCode.trim())}
          style={logicalStyle(({ pressed }) => [
            authStyles.button,
            (busy || (!awaitingCode && (!emailAddress.trim() || !password)) || (awaitingCode && !verificationCode.trim())) && styles.disabled,
            pressed && styles.pressed,
          ])}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : (
            <Text style={logicalStyle(authStyles.buttonText)}>{awaitingCode ? tx('تأكيد الرمز') : tx('تسجيل الدخول')}</Text>
          )}
        </Pressable>

        {!awaitingCode ? (
          <>
            <Text style={logicalStyle(authStyles.separator)}>{tx('أو')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={signInWithGoogle}
              disabled={busy}
              style={logicalStyle(({ pressed }) => [authStyles.secondaryButton, pressed && styles.pressed])}
            >
              {googleBusy ? <ActivityIndicator color="#26352B" /> : <Feather name="globe" size={17} color="#26352B" />}
              <Text style={logicalStyle(authStyles.secondaryButtonText)}>{tx('المتابعة باستخدام Google')}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => signIn.mfa.sendEmailCode()}
            style={logicalStyle(styles.resend)}
          >
            <Text style={logicalStyle(authStyles.linkAction)}>{tx('إعادة إرسال الرمز')}</Text>
          </Pressable>
        )}

        <View style={logicalStyle(authStyles.linkRow)}>
          <Text style={logicalStyle(authStyles.linkText)}>{tx('ما عندك حساب؟')}</Text>
          <Link href="/sign-up" asChild>
            <Pressable>
              <Text style={logicalStyle(authStyles.linkAction)}>{tx('أنشئ حسابًا')}</Text>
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
