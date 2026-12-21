'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { redeemAccessCoupon } from '@workspace/api-client-react';
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { KeyboardAvoidingView as NativeKeyboardAvoidingView } from 'react-native-keyboard-controller';
import type { PurchasesPackage } from 'react-native-purchases';
import { ActionButton, Card, Heading, Page } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import {
  REVENUECAT_MODE,
  PLAY_SANDBOX_TESTING,
  isExpoGoPreview,
  packagePeriodLabel,
  useSubscription,
  type PurchaseOutcome,
} from '@/lib/subscriptions';

import { billingTestNotice } from '@/lib/billing-config';
import { beginSubscriptionCheckout } from '@/lib/subscription-checkout';
import { verificationMessage } from '@/lib/subscription-verification';
type Notice = { tone: 'ok' | 'warn' | 'error'; text: string } | null;

const PRIVACY_POLICY_URL = 'https://njaarjeedamalm.blogspot.com/2026/10/blog-post.html';
const TERMS_OF_USE_URL = 'https://njaarjeedamalm.blogspot.com/2026/12/blog-post.html';

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
}

export default function SubscriptionScreen() {
  useUiLanguage();
  const colors = useColors();
  const sub = useSubscription();
  const { getToken } = useAuth();
  const [selected, setSelected] = useState<PurchasesPackage | null>(null);
  const [confirmPkg, setConfirmPkg] = useState<PurchasesPackage | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, setPending] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponNotice, setCouponNotice] = useState<Notice>(null);

  const packages = sub.offering?.availablePackages ?? [];
  const chosen = selected && packages.some((p) => p.identifier === selected.identifier) ? selected : packages[0] ?? null;
  const status = sub.server.kind === 'ok' ? sub.server.status : null;
  const active = status?.active === true;
  const isTest = (status?.mode ?? REVENUECAT_MODE) === 'test';
  const isPlaySandboxTest = isTest && REVENUECAT_MODE === 'live' && PLAY_SANDBOX_TESTING;
  const verificationNotice = verificationMessage(status?.verificationIssue);

  // Never send an acknowledged transaction through checkout a second time.
  useEffect(() => {
    if (!pending || active || verificationNotice) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const check = async () => {
      const result = await sub.refreshServerStatus();
      if (disposed) return;
      if (result.kind === 'ok' && result.status.active) {
        setPending(false);
        setNotice({ tone: 'ok', text: tx('تم تأكيد اشتراكك. ميزات برو مفعّلة.') });
      } else if (result.kind === 'ok' && verificationMessage(result.status.verificationIssue)) {
        setPending(false);
        setNotice(null);
      } else if (++attempts < 12) {
        timer = setTimeout(() => void check(), 10000);
      }
    };
    timer = setTimeout(() => void check(), 10000);
    return () => { disposed = true; if (timer) clearTimeout(timer); };
  }, [pending, active, verificationNotice, sub.userId, sub.refreshServerStatus]);

  useEffect(() => {
    setPending(false);
    setNotice(null);
  }, [sub.userId]);

  const handleOutcome = (o: PurchaseOutcome, verb: string) => {
    if (o.kind === 'stale') return;
    if (o.kind === 'verified') {
      setPending(false);
      setNotice({ tone: 'ok', text: tx('تم {0} وتأكيده من الخادم. ميزات برو مفعّلة.', verb) });
    } else if (o.kind === 'pending') {
      setPending(true);
      setNotice({ tone: 'warn', text: tx('وصلت نتيجة العملية من المتجر والتحقق جارٍ تلقائيًا. لا تدفع مرة ثانية؛ يمكنك أيضًا استعادة المشتريات. لن تُفعّل الميزات قبل تأكيد الاشتراك.') });
    } else if (o.kind === 'cancelled') {
      setNotice({ tone: 'warn', text: tx('تم إلغاء العملية، لم يتم خصم أي مبلغ.') });
    } else {
      setNotice({ tone: 'error', text: o.message });
    }
  };

  const doPurchase = async (pkg: PurchasesPackage) => {
    setConfirmPkg(null);
    setNotice(null);
    handleOutcome(await sub.purchase(pkg), tx('الاشتراك'));
  };

  const doRestore = async () => {
    setNotice(null);
    handleOutcome(await sub.restore(), tx('استعادة المشتريات'));
  };

  const retryVerify = async () => {
    const s = await sub.refreshServerStatus();
    if (s.kind === 'ok' && s.status.active) {
      setPending(false);
      setNotice({ tone: 'ok', text: tx('تم تأكيد اشتراكك من الخادم.') });
    } else if (s.kind !== 'idle') {
      setNotice({ tone: 'warn', text: tx('ما زال التأكيد معلقًا. حاول مرة أخرى بعد قليل.') });
    }
  };

  const openLegalLink = (url: string) => {
    void Linking.openURL(url).catch(() => {
      Alert.alert(tx('تعذر فتح الرابط'), tx('تحقق من اتصالك ثم حاول مجددًا.'));
    });
  };

  const legalLinks = (
    <View style={logicalStyle(styles.legalLinks)} testID="subscription-legal-links">
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={tx('سياسة الخصوصية')}
        accessibilityHint={tx('يفتح في المتصفح')}
        onPress={() => openLegalLink(PRIVACY_POLICY_URL)}
        style={({ pressed }) => [styles.legalLink, { opacity: pressed ? 0.7 : 1 }]}
        testID="privacy-policy-link"
      >
        <Text style={logicalStyle([styles.legalLinkText, { color: colors.primary }])}>{tx('سياسة الخصوصية')}</Text>
      </Pressable>
      <Text style={logicalStyle([styles.legalSeparator, { color: colors.mutedForeground }])}>•</Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={tx('شروط الاستخدام')}
        accessibilityHint={tx('يفتح في المتصفح')}
        onPress={() => openLegalLink(TERMS_OF_USE_URL)}
        style={({ pressed }) => [styles.legalLink, { opacity: pressed ? 0.7 : 1 }]}
        testID="terms-of-use-link"
      >
        <Text style={logicalStyle([styles.legalLinkText, { color: colors.primary }])}>{tx('شروط الاستخدام')}</Text>
      </Pressable>
    </View>
  );

  const redeemCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code || couponBusy) return;
    setCouponBusy(true);
    setCouponNotice(null);
    try {
      const token = await getToken();
      if (!token) {
        setCouponNotice({ tone: 'error', text: tx('انتهت جلستك. سجّل الدخول مجددًا قبل استخدام القسيمة.') });
        return;
      }
      const result = await redeemAccessCoupon({ code }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCouponCode('');
      setCouponNotice({
        tone: 'ok',
        text: tx('تم تفعيل {0} يومًا من ماكروز برو{1}.', result.durationDays, formatDate(result.expiresAt) ? tx(' حتى {0}', formatDate(result.expiresAt)) : ''),
      });
      await sub.refreshServerStatus();
    } catch (error) {
      const detail = error && typeof error === 'object' && 'data' in error
        ? (error as { data?: { error?: string } }).data?.error
        : undefined;
      const statusCode = error && typeof error === 'object' && 'status' in error
        ? Number((error as { status?: unknown }).status)
        : 0;
      if (statusCode === 409 || statusCode === 503) await sub.refreshServerStatus().catch(() => null);
      setCouponNotice({
        tone: 'error',
        text: detail || tx('تعذر تأكيد القسيمة الآن. تحقق من الرمز واتصال الإنترنت ثم حاول مجددًا.'),
      });
    } finally {
      setCouponBusy(false);
    }
  };

  const noticeColor = (t: 'ok' | 'warn' | 'error') => (t === 'ok' ? colors.protein : t === 'warn' ? colors.carbs : colors.destructive);

  const back = (
    <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} style={logicalStyle([styles.back, { backgroundColor: colors.muted }])} testID="subscription-back">
      <Feather name="arrow-right" size={18} color={colors.foreground} />
    </Pressable>
  );

  // Signed out: no anonymous purchases.
  if (!sub.userId) {
    return (
      <Page>
        {back}
        <Heading title={tx('ماكروز برو')} subtitle={tx('أنشئ حسابًا للاشتراك أو استعادة مشترياتك')} />
        <Card style={logicalStyle(styles.gap)}>
          <Feather name="lock" size={22} color={colors.primary} />
          <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>{tx('يرتبط الاشتراك بحسابك حتى يبقى معك على أي جهاز. أنشئ حسابًا مجانيًا قبل الشراء.')}</Text>
          <ActionButton title={tx('إنشاء حساب مجاني')} onPress={() => router.push('/sign-up')} testID="subscription-sign-up" />
        </Card>
        {legalLinks}
      </Page>
    );
  }

  return (
    <Page>
      {back}
      <Heading title={tx('ماكروز برو')} subtitle={tx('اشتراك يفتح المدرب الذكي والتحليلات المتقدمة')} />

      {isTest ? (
        <View style={logicalStyle([styles.banner, { backgroundColor: colors.accent }])} testID="test-mode-banner">
          <Feather name="info" size={16} color={colors.accentForeground} />
          <Text style={logicalStyle([styles.bannerText, { color: colors.accentForeground }])}>
            {billingTestNotice(REVENUECAT_MODE, isPlaySandboxTest)}
            {isExpoGoPreview ? tx(' في Expo Go تكون العمليات محاكاة ولا تفعّل الميزات المدفوعة.') : ''}
          </Text>
        </View>
      ) : null}

      <Card style={logicalStyle(styles.gap)}>
        <View style={logicalStyle(styles.row)}>
          <Feather name={active ? 'award' : 'shield'} size={20} color={active ? colors.protein : colors.mutedForeground} />
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('حالة الاشتراك')}</Text>
          {sub.server.kind === 'loading' ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        </View>
        {sub.server.kind === 'ok' ? (
          !status?.configured ? (
            <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>{tx('الاشتراكات غير مُعدّة على الخادم بعد.')}</Text>
          ) : active ? (
            <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>
              {tx('مفعّل ومؤكد من الخادم')}{formatDate(status.expiresAt) ? tx(' حتى {0}', formatDate(status.expiresAt)) : ''}.
            </Text>
          ) : (
            <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>{pending ? tx('جارٍ تأكيد عملية المتجر، لا يلزم إعادة الدفع.') : tx('لا يوجد وصول برو مفعّل حاليًا.')}</Text>
          )
        ) : sub.server.kind === 'loading' || sub.server.kind === 'idle' ? (
          <View style={logicalStyle([styles.skeleton, { backgroundColor: colors.muted }])} />
        ) : (
          <>
            <Text style={logicalStyle([styles.body, { color: colors.destructive }])}>
              {sub.server.kind === 'offline'
                ? tx('لا يوجد اتصال بالإنترنت، تعذر التحقق من اشتراكك.')
                : sub.server.kind === 'unavailable'
                  ? tx('خدمة التحقق غير متاحة مؤقتًا.')
                  : sub.server.kind === 'signedOut'
                    ? tx('انتهت جلستك، سجّل الدخول مجددًا.')
                    : sub.server.message}
            </Text>
            <ActionButton title={tx('إعادة المحاولة')} secondary onPress={() => void sub.refreshServerStatus()} testID="retry-status" />
          </>
        )}
        {pending && !active ? (
          <ActionButton title={tx('إعادة التحقق من الخادم')} secondary loading={sub.server.kind === 'loading'} onPress={() => void retryVerify()} testID="retry-verify" />
        ) : null}
      </Card>

      {verificationNotice ? (
        <View style={logicalStyle([styles.banner, { borderColor: colors.primary, borderWidth: 1 }])} testID="verification-reason">
          <Feather name="info" size={16} color={colors.primary} />
          <Text style={logicalStyle([styles.bannerText, { color: colors.foreground }])}>{verificationNotice}</Text>
        </View>
      ) : null}

      {notice && !verificationNotice ? (
        <View style={logicalStyle([styles.banner, { borderColor: noticeColor(notice.tone), borderWidth: 1 }])} testID="subscription-notice">
          <Feather name={notice.tone === 'ok' ? 'check-circle' : 'alert-circle'} size={16} color={noticeColor(notice.tone)} />
          <Text style={logicalStyle([styles.bannerText, { color: colors.foreground }])}>{notice.text}</Text>
        </View>
      ) : null}

      {!active ? (
        <Card style={logicalStyle(styles.gap)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('اختر خطتك')}</Text>
          {sub.sdkState === 'notConfigured' ? (
            <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>{sub.sdkError ?? tx('المدفوعات غير مُعدّة في هذا الإصدار.')}</Text>
          ) : sub.sdkState === 'error' ? (
            <Text style={logicalStyle([styles.body, { color: colors.destructive }])}>{tx('تعذر تهيئة المتجر: ')}{sub.sdkError}</Text>
          ) : sub.sdkState === 'configuring' || sub.offeringsLoading ? (
            <>
              <View style={logicalStyle([styles.skeletonTall, { backgroundColor: colors.muted }])} />
              <View style={logicalStyle([styles.skeletonTall, { backgroundColor: colors.muted }])} />
            </>
          ) : sub.offeringsError ? (
            <>
              <Text style={logicalStyle([styles.body, { color: colors.destructive }])}>{sub.offeringsError}</Text>
              <ActionButton title={tx('تحديث الخطط')} secondary onPress={() => void sub.refreshOfferings()} testID="refresh-offerings" />
            </>
          ) : packages.length === 0 ? (
            <>
              <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>{tx('لا توجد خطط متاحة حاليًا.')}</Text>
              <ActionButton title={tx('تحديث الخطط')} secondary onPress={() => void sub.refreshOfferings()} testID="refresh-offerings" />
            </>
          ) : (
            <>
              {packages.map((pkg) => {
                const on = chosen?.identifier === pkg.identifier;
                return (
                  <Pressable
                    key={pkg.identifier}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setSelected(pkg)}
                    style={logicalStyle([styles.plan, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.secondary : colors.card }])}
                    testID={`plan-${pkg.identifier}`}
                  >
                    <View style={logicalStyle([styles.radio, { borderColor: on ? colors.primary : colors.border }])}>
                      {on ? <View style={logicalStyle([styles.radioDot, { backgroundColor: colors.primary }])} /> : null}
                    </View>
                    <View style={logicalStyle({ flex: 1 })}>
                      <Text style={logicalStyle([styles.planName, { color: colors.foreground }])}>{packagePeriodLabel(pkg)}</Text>
                      <Text style={logicalStyle([styles.small, { color: colors.mutedForeground }])}>{tx('ماكروز برو • ميزات الذكاء الاصطناعي')}</Text>
                    </View>
                    <Text style={logicalStyle([styles.price, { color: colors.foreground }])}>{pkg.product.priceString}</Text>
                  </Pressable>
                );
              })}
              <ActionButton
                title={chosen ? tx('اشترك ({0})', chosen.product.priceString) : tx('اشترك')}
                disabled={!chosen || pending || !!verificationNotice || sub.busy !== null || sub.sdkState !== 'ready'}
                loading={sub.busy === 'purchase'}
                onPress={() => void beginSubscriptionCheckout(chosen, isTest, setConfirmPkg, doPurchase)}
                testID="subscribe"
              />
            </>
          )}
        </Card>
      ) : null}

      <Card style={logicalStyle(styles.gap)}>
        <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('لديك رمز وصول مجاني؟')}</Text>
        <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
          {tx('أدخل الرمز الذي حصلت عليه لتفعيل أيام ماكروز برو. هذا الرمز يمنح وصولًا مجانيًا ولا يغيّر سعر الشراء في Google Play.')}</Text>
        <NativeKeyboardAvoidingView behavior="padding" keyboardVerticalOffset={0}>
          <TextInput
            accessibilityLabel={tx('رمز الوصول المجاني')}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={32}
            onChangeText={(value) => setCouponCode(value.toUpperCase().replace(/\s/g, ''))}
            onSubmitEditing={() => void redeemCoupon()}
            placeholder={tx('مثال: MACRO-30')}
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
            style={logicalStyle([styles.couponInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }])}
            testID="access-coupon-input"
            value={couponCode}
          />
          <ActionButton
            title={tx('تفعيل الرمز')}
            disabled={!couponCode.trim() || couponBusy}
            loading={couponBusy}
            onPress={() => void redeemCoupon()}
            testID="redeem-access-coupon"
          />
        </NativeKeyboardAvoidingView>
        {couponNotice ? (
          <View style={logicalStyle([styles.banner, { borderColor: noticeColor(couponNotice.tone), borderWidth: 1 }])} testID="access-coupon-notice" accessibilityRole="alert">
            <Feather name={couponNotice.tone === 'ok' ? 'check-circle' : 'alert-circle'} size={16} color={noticeColor(couponNotice.tone)} />
            <Text style={logicalStyle([styles.bannerText, { color: colors.foreground }])}>{couponNotice.text}</Text>
          </View>
        ) : null}
      </Card>

      <Card style={logicalStyle(styles.gap)}>
        <ActionButton
          title={tx('استعادة المشتريات')}
          secondary
          disabled={sub.busy !== null || sub.sdkState !== 'ready'}
          loading={sub.busy === 'restore'}
          onPress={() => void doRestore()}
          icon={<Feather name="rotate-ccw" size={15} color={colors.secondaryForeground} />}
          testID="restore"
        />
        {sub.managementUrl ? (
          <ActionButton
            title={tx('إدارة الاشتراك')}
            secondary
            onPress={() => void Linking.openURL(sub.managementUrl as string).catch(() => setNotice({ tone: 'error', text: tx('تعذر فتح صفحة الإدارة') }))}
            icon={<Feather name="external-link" size={15} color={colors.secondaryForeground} />}
            testID="manage-subscription"
          />
        ) : null}
        <Text style={logicalStyle([styles.small, { color: colors.mutedForeground }])}>{tx('يتم تفعيل الميزات فقط بعد تأكيد الخادم لاشتراكك.')}</Text>
      </Card>
      {legalLinks}

      <Modal visible={isTest && confirmPkg !== null} transparent animationType="fade" onRequestClose={() => setConfirmPkg(null)}>
        <View style={logicalStyle(styles.overlay)}>
          <View style={logicalStyle([styles.modal, { backgroundColor: colors.card }])} testID="confirm-test-purchase">
            <Feather name="alert-triangle" size={22} color={colors.carbs} />
            <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('تأكيد شراء تجريبي')}</Text>
            <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>
              {isTest
                ? isPlaySandboxTest
                  ? tx('ستختبر خطة {0} بسعر {1} عبر Google Play. أكمل فقط بحساب مُضاف إلى اختبار الترخيص؛ وإلا فقد يتم تحصيل المبلغ.', confirmPkg ? packagePeriodLabel(confirmPkg) : '', confirmPkg?.product.priceString ?? '')
                  : tx('ستشتري خطة {0} بسعر {1} عبر متجر الاختبار. هذه عملية تجريبية ولن يتم خصم أي مبلغ حقيقي.', confirmPkg ? packagePeriodLabel(confirmPkg) : '', confirmPkg?.product.priceString ?? '')
                : tx('هذه عملية دفع حقيقية.')}
            </Text>
            <View style={logicalStyle(styles.modalActions)}>
              <View style={logicalStyle({ flex: 1 })}>
                <ActionButton title={tx('إلغاء')} secondary onPress={() => setConfirmPkg(null)} testID="cancel-purchase" />
              </View>
              <View style={logicalStyle({ flex: 1 })}>
                <ActionButton title={tx('متابعة')} disabled={!isTest} onPress={() => confirmPkg && void doPurchase(confirmPkg)} testID="confirm-purchase" />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginBottom: 8 },
  gap: { gap: 12, marginBottom: 14 },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 17, textAlign: 'right', flex: 1 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 22, textAlign: 'right' },
  small: { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'right' },
  banner: { flexDirection: 'row-reverse', gap: 8, padding: 12, borderRadius: 14, marginBottom: 14, alignItems: 'flex-start' },
  bannerText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 20, textAlign: 'right' },
  skeleton: { height: 16, borderRadius: 8, width: '60%', alignSelf: 'flex-end' },
  skeletonTall: { height: 64, borderRadius: 14 },
  plan: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  planName: { fontFamily: 'Inter_600SemiBold', fontSize: 15, textAlign: 'right' },
  price: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  couponInput: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, marginBottom: 10, fontFamily: 'Inter_600SemiBold', fontSize: 16, textAlign: 'center' },
  legalLinks: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingVertical: 10, paddingHorizontal: 8 },
  legalLink: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 4 },
  legalLinkText: { fontSize: 12, fontWeight: '600', textDecorationLine: 'underline', textAlign: 'center' },
  legalSeparator: { fontSize: 12 },
  overlay: { flex: 1, backgroundColor: 'rgba(20,22,18,0.45)', justifyContent: 'center', padding: 24 },
  modal: { borderRadius: 20, padding: 20, gap: 12, alignItems: 'stretch' },
  modalActions: { flexDirection: 'row-reverse', gap: 10 },
});
