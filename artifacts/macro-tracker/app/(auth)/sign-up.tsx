'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { Feather } from '@/components/SafeFeather';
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
import { googleAuthFeedback, googleRedirectUri } from '@/lib/google-auth';

WebBrowser.maybeCompleteAuthSession();

export default function SignUpScreen() {
  useUiLanguage();
  const router = useRouter();
  const { signUp, errors, fetchStatus } = useSignUp();
  const { isSignedIn } = useAuth();
  const { startSSOFlow } = useSSO();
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

  const submitSignUp = async () => {
    setMessage('');
    const { error } = await signUp.password({
      emailAddress: emailAddress.trim(),
      password,
    });
    if (error) {
      setMessage(error.message || tx('تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.'));
      return;
    }
    const { error: verificationError } = await signUp.verifications.sendEmailCode();
    if (verificationError) {
      setMessage(verificationError.message || tx('تعذر إرسال رمز التحقق إلى بريدك.'));
      return;
    }
    setVerificationSent(true);
  };

  const verifyEmail = async () => {
    const { error } = await signUp.verifications.verifyEmailCode({
      code: verificationCode.trim(),
    });
    if (error) {
      setMessage(error.message || tx('رمز التحقق غير صحيح.'));
      return;
    }
    if (signUp.status === 'complete') await finalizeSignUp();
  };

  const signUpWithGoogle = async () => {
    setGoogleBusy(true);
    setMessage('');
    try {
      const result = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl: googleRedirectUri('sign-up'),
      });
      const { createdSessionId, setActive } = result;
      if (createdSessionId && setActive) {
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
        console.info('[Google auth]', {
          browserResult: result.authSessionResult?.type ?? 'not_started',
          signInStatus: result.signIn?.status,
          signUpStatus: result.signUp?.status,
        });
        setMessage(googleAuthFeedback(result));
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : tx('تعذر التسجيل عبر Google.'));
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
                autoComplete="new-password"
                secureTextEntry
                textContentType="newPassword"
                placeholder={tx('أنشئ كلمة مرور')}
                placeholderTextColor="#9AA49B"
              />
              <Text style={logicalStyle(authStyles.helper)}>{tx('ستحتاج إلى تأكيد بريدك قبل استخدام الحساب.')}</Text>
            </View>
          </>
        )}

        {message ? <Text style={logicalStyle(authStyles.error)}>{message}</Text> : null}
        {!verificationSent && errors.fields.emailAddress?.message ? (
          <Text style={logicalStyle(authStyles.error)}>{errors.fields.emailAddress.message}</Text>
        ) : null}
        {!verificationSent && errors.fields.password?.message ? (
          <Text style={logicalStyle(authStyles.error)}>{errors.fields.password.message}</Text>
        ) : null}
        {verificationSent && errors.fields.code?.message ? (
          <Text style={logicalStyle(authStyles.error)}>{errors.fields.code.message}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={verificationSent ? verifyEmail : submitSignUp}
          disabled={busy || (verificationSent ? !verificationCode.trim() : (!emailAddress.trim() || !password))}
          style={logicalStyle(({ pressed }) => [
            authStyles.button,
            (busy || (verificationSent ? !verificationCode.trim() : (!emailAddress.trim() || !password))) && styles.disabled,
            pressed && styles.pressed,
          ])}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : (
            <Text style={logicalStyle(authStyles.buttonText)}>{verificationSent ? tx('تأكيد وإنشاء الحساب') : tx('إنشاء الحساب')}</Text>
          )}
        </Pressable>

        {!verificationSent ? (
          <>
            <Text style={logicalStyle(authStyles.separator)}>{tx('أو')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={signUpWithGoogle}
              disabled={busy}
              style={logicalStyle(({ pressed }) => [authStyles.secondaryButton, pressed && styles.pressed])}
            >
              {googleBusy ? <ActivityIndicator color="#26352B" /> : <Feather name="globe" size={17} color="#26352B" />}
              <Text style={logicalStyle(authStyles.secondaryButtonText)}>{tx('التسجيل باستخدام Google')}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => signUp.verifications.sendEmailCode()}
            style={logicalStyle(styles.resend)}
          >
            <Text style={logicalStyle(authStyles.linkAction)}>{tx('إعادة إرسال الرمز')}</Text>
          </Pressable>
        )}

        <View style={logicalStyle(authStyles.linkRow)}>
          <Text style={logicalStyle(authStyles.linkText)}>{tx('لديك حساب؟')}</Text>
          <Link href="/sign-in" asChild>
            <Pressable>
              <Text style={logicalStyle(authStyles.linkAction)}>{tx('تسجيل الدخول')}</Text>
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
