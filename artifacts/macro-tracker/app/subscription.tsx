import { Feather } from '@/components/SafeFeather';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { redeemAccessCoupon } from '@workspace/api-client-react';
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
}

export default function SubscriptionScreen() {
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
        setNotice({ tone: 'ok', text: 'تم تأكيد اشتراكك. ميزات برو مفعّلة.' });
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
      setNotice({ tone: 'ok', text: `تم ${verb} وتأكيده من الخادم. ميزات برو مفعّلة.` });
    } else if (o.kind === 'pending') {
      setPending(true);
      setNotice({ tone: 'warn', text: 'وصلت نتيجة العملية من المتجر والتحقق جارٍ تلقائيًا. لا تدفع مرة ثانية؛ يمكنك أيضًا استعادة المشتريات. لن تُفعّل الميزات قبل تأكيد الاشتراك.' });
    } else if (o.kind === 'cancelled') {
      setNotice({ tone: 'warn', text: 'تم إلغاء العملية، لم يتم خصم أي مبلغ.' });
    } else {
      setNotice({ tone: 'error', text: o.message });
    }
  };

  const doPurchase = async (pkg: PurchasesPackage) => {
    setConfirmPkg(null);
    setNotice(null);
    handleOutcome(await sub.purchase(pkg), 'الاشتراك');
  };

  const doRestore = async () => {
    setNotice(null);
    handleOutcome(await sub.restore(), 'استعادة المشتريات');
  };

  const retryVerify = async () => {
    const s = await sub.refreshServerStatus();
    if (s.kind === 'ok' && s.status.active) {
      setPending(false);
      setNotice({ tone: 'ok', text: 'تم تأكيد اشتراكك من الخادم.' });
    } else if (s.kind !== 'idle') {
      setNotice({ tone: 'warn', text: 'ما زال التأكيد معلقًا. حاول مرة أخرى بعد قليل.' });
    }
  };

  const redeemCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code || couponBusy) return;
    setCouponBusy(true);
    setCouponNotice(null);
    try {
      const token = await getToken();
      if (!token) {
        setCouponNotice({ tone: 'error', text: 'انتهت جلستك. سجّل الدخول مجددًا قبل استخدام القسيمة.' });
        return;
      }
      const result = await redeemAccessCoupon({ code }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCouponCode('');
      setCouponNotice({
        tone: 'ok',
        text: `تم تفعيل ${result.durationDays} يومًا من ماكروز برو${formatDate(result.expiresAt) ? ` حتى ${formatDate(result.expiresAt)}` : ''}.`,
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
        text: detail || 'تعذر تأكيد القسيمة الآن. تحقق من الرمز واتصال الإنترنت ثم حاول مجددًا.',
      });
    } finally {
      setCouponBusy(false);
    }
  };

  const noticeColor = (t: 'ok' | 'warn' | 'error') => (t === 'ok' ? colors.protein : t === 'warn' ? colors.carbs : colors.destructive);

  const back = (
    <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} style={[styles.back, { backgroundColor: colors.muted }]} testID="subscription-back">
      <Feather name="arrow-right" size={18} color={colors.foreground} />
    </Pressable>
  );

  // Signed out: no anonymous purchases.
  if (!sub.userId) {
    return (
      <Page>
        {back}
        <Heading title="ماكروز برو" subtitle="سجّل الدخول للاشتراك أو استعادة مشترياتك" />
        <Card style={styles.gap}>
          <Feather name="lock" size={22} color={colors.primary} />
          <Text style={[styles.body, { color: colors.foreground }]}>يرتبط الاشتراك بحسابك حتى يبقى معك على أي جهاز. لا يمكن الشراء دون تسجيل الدخول.</Text>
          <ActionButton title="تسجيل الدخول" onPress={() => router.push('/sign-in')} testID="subscription-sign-in" />
        </Card>
      </Page>
    );
  }

  return (
    <Page>
      {back}
      <Heading title="ماكروز برو" subtitle="اشتراك يفتح المدرب الذكي والتحليلات المتقدمة" />

      {isTest ? (
        <View style={[styles.banner, { backgroundColor: colors.accent }]} testID="test-mode-banner">
          <Feather name="info" size={16} color={colors.accentForeground} />
          <Text style={[styles.bannerText, { color: colors.accentForeground }]}>
            {billingTestNotice(REVENUECAT_MODE, isPlaySandboxTest)}
            {isExpoGoPreview ? ' في Expo Go تكون العمليات محاكاة ولا تفعّل الميزات المدفوعة.' : ''}
          </Text>
        </View>
      ) : null}

      <Card style={styles.gap}>
        <View style={styles.row}>
          <Feather name={active ? 'award' : 'shield'} size={20} color={active ? colors.protein : colors.mutedForeground} />
          <Text style={[styles.title, { color: colors.foreground }]}>حالة الاشتراك</Text>
          {sub.server.kind === 'loading' ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        </View>
        {sub.server.kind === 'ok' ? (
          !status?.configured ? (
            <Text style={[styles.body, { color: colors.mutedForeground }]}>الاشتراكات غير مُعدّة على الخادم بعد.</Text>
          ) : active ? (
            <Text style={[styles.body, { color: colors.foreground }]}>
              مفعّل ومؤكد من الخادم{formatDate(status.expiresAt) ? ` حتى ${formatDate(status.expiresAt)}` : ''}.
            </Text>
          ) : (
            <Text style={[styles.body, { color: colors.mutedForeground }]}>{pending ? 'جارٍ تأكيد عملية المتجر، لا يلزم إعادة الدفع.' : 'لا يوجد وصول برو مفعّل حاليًا.'}</Text>
          )
        ) : sub.server.kind === 'loading' || sub.server.kind === 'idle' ? (
          <View style={[styles.skeleton, { backgroundColor: colors.muted }]} />
        ) : (
          <>
            <Text style={[styles.body, { color: colors.destructive }]}>
              {sub.server.kind === 'offline'
                ? 'لا يوجد اتصال بالإنترنت، تعذر التحقق من اشتراكك.'
                : sub.server.kind === 'unavailable'
                  ? 'خدمة التحقق غير متاحة مؤقتًا.'
                  : sub.server.kind === 'signedOut'
                    ? 'انتهت جلستك، سجّل الدخول مجددًا.'
                    : sub.server.message}
            </Text>
            <ActionButton title="إعادة المحاولة" secondary onPress={() => void sub.refreshServerStatus()} testID="retry-status" />
          </>
        )}
        {pending && !active ? (
          <ActionButton title="إعادة التحقق من الخادم" secondary loading={sub.server.kind === 'loading'} onPress={() => void retryVerify()} testID="retry-verify" />
        ) : null}
      </Card>

      {verificationNotice ? (
        <View style={[styles.banner, { borderColor: colors.primary, borderWidth: 1 }]} testID="verification-reason">
          <Feather name="info" size={16} color={colors.primary} />
          <Text style={[styles.bannerText, { color: colors.foreground }]}>{verificationNotice}</Text>
        </View>
      ) : null}

      {notice && !verificationNotice ? (
        <View style={[styles.banner, { borderColor: noticeColor(notice.tone), borderWidth: 1 }]} testID="subscription-notice">
          <Feather name={notice.tone === 'ok' ? 'check-circle' : 'alert-circle'} size={16} color={noticeColor(notice.tone)} />
          <Text style={[styles.bannerText, { color: colors.foreground }]}>{notice.text}</Text>
        </View>
      ) : null}

      {!active ? (
        <Card style={styles.gap}>
          <Text style={[styles.title, { color: colors.foreground }]}>اختر خطتك</Text>
          {sub.sdkState === 'notConfigured' ? (
            <Text style={[styles.body, { color: colors.mutedForeground }]}>{sub.sdkError ?? 'المدفوعات غير مُعدّة في هذا الإصدار.'}</Text>
          ) : sub.sdkState === 'error' ? (
            <Text style={[styles.body, { color: colors.destructive }]}>تعذر تهيئة المتجر: {sub.sdkError}</Text>
          ) : sub.sdkState === 'configuring' || sub.offeringsLoading ? (
            <>
              <View style={[styles.skeletonTall, { backgroundColor: colors.muted }]} />
              <View style={[styles.skeletonTall, { backgroundColor: colors.muted }]} />
            </>
          ) : sub.offeringsError ? (
            <>
              <Text style={[styles.body, { color: colors.destructive }]}>{sub.offeringsError}</Text>
              <ActionButton title="تحديث الخطط" secondary onPress={() => void sub.refreshOfferings()} testID="refresh-offerings" />
            </>
          ) : packages.length === 0 ? (
            <>
              <Text style={[styles.body, { color: colors.mutedForeground }]}>لا توجد خطط متاحة حاليًا.</Text>
              <ActionButton title="تحديث الخطط" secondary onPress={() => void sub.refreshOfferings()} testID="refresh-offerings" />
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
                    style={[styles.plan, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.secondary : colors.card }]}
                    testID={`plan-${pkg.identifier}`}
                  >
                    <View style={[styles.radio, { borderColor: on ? colors.primary : colors.border }]}>
                      {on ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.planName, { color: colors.foreground }]}>{packagePeriodLabel(pkg)}</Text>
                      <Text style={[styles.small, { color: colors.mutedForeground }]}>ماكروز برو • ميزات الذكاء الاصطناعي</Text>
                    </View>
                    <Text style={[styles.price, { color: colors.foreground }]}>{pkg.product.priceString}</Text>
                  </Pressable>
                );
              })}
              <ActionButton
                title={chosen ? `اشترك (${chosen.product.priceString})` : 'اشترك'}
                disabled={!chosen || pending || !!verificationNotice || sub.busy !== null || sub.sdkState !== 'ready'}
                loading={sub.busy === 'purchase'}
                onPress={() => void beginSubscriptionCheckout(chosen, isTest, setConfirmPkg, doPurchase)}
                testID="subscribe"
              />
            </>
          )}
        </Card>
      ) : null}

      <Card style={styles.gap}>
        <Text style={[styles.title, { color: colors.foreground }]}>لديك رمز وصول مجاني؟</Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          أدخل الرمز الذي حصلت عليه لتفعيل أيام ماكروز برو. هذا الرمز يمنح وصولًا مجانيًا ولا يغيّر سعر الشراء في Google Play.
        </Text>
        <NativeKeyboardAvoidingView behavior="padding" keyboardVerticalOffset={0}>
          <TextInput
            accessibilityLabel="رمز الوصول المجاني"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={32}
            onChangeText={(value) => setCouponCode(value.toUpperCase().replace(/\s/g, ''))}
            onSubmitEditing={() => void redeemCoupon()}
            placeholder="مثال: MACRO-30"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
            style={[styles.couponInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
            testID="access-coupon-input"
            value={couponCode}
          />
          <ActionButton
            title="تفعيل الرمز"
            disabled={!couponCode.trim() || couponBusy}
            loading={couponBusy}
            onPress={() => void redeemCoupon()}
            testID="redeem-access-coupon"
          />
        </NativeKeyboardAvoidingView>
        {couponNotice ? (
          <View style={[styles.banner, { borderColor: noticeColor(couponNotice.tone), borderWidth: 1 }]} testID="access-coupon-notice" accessibilityRole="alert">
            <Feather name={couponNotice.tone === 'ok' ? 'check-circle' : 'alert-circle'} size={16} color={noticeColor(couponNotice.tone)} />
            <Text style={[styles.bannerText, { color: colors.foreground }]}>{couponNotice.text}</Text>
          </View>
        ) : null}
      </Card>

      <Card style={styles.gap}>
        <ActionButton
          title="استعادة المشتريات"
          secondary
          disabled={sub.busy !== null || sub.sdkState !== 'ready'}
          loading={sub.busy === 'restore'}
          onPress={() => void doRestore()}
          icon={<Feather name="rotate-ccw" size={15} color={colors.secondaryForeground} />}
          testID="restore"
        />
        {sub.managementUrl ? (
          <ActionButton
            title="إدارة الاشتراك"
            secondary
            onPress={() => void Linking.openURL(sub.managementUrl as string).catch(() => setNotice({ tone: 'error', text: 'تعذر فتح صفحة الإدارة' }))}
            icon={<Feather name="external-link" size={15} color={colors.secondaryForeground} />}
            testID="manage-subscription"
          />
        ) : null}
        <Text style={[styles.small, { color: colors.mutedForeground }]}>يتم تفعيل الميزات فقط بعد تأكيد الخادم لاشتراكك.</Text>
      </Card>

      <Modal visible={isTest && confirmPkg !== null} transparent animationType="fade" onRequestClose={() => setConfirmPkg(null)}>
        <View style={styles.overlay}>
          <View style={[styles.modal, { backgroundColor: colors.card }]} testID="confirm-test-purchase">
            <Feather name="alert-triangle" size={22} color={colors.carbs} />
            <Text style={[styles.title, { color: colors.foreground }]}>تأكيد شراء تجريبي</Text>
            <Text style={[styles.body, { color: colors.foreground }]}>
              {isTest
                ? isPlaySandboxTest
                  ? `ستختبر خطة ${confirmPkg ? packagePeriodLabel(confirmPkg) : ''} بسعر ${confirmPkg?.product.priceString ?? ''} عبر Google Play. أكمل فقط بحساب مُضاف إلى اختبار الترخيص؛ وإلا فقد يتم تحصيل المبلغ.`
                  : `ستشتري خطة ${confirmPkg ? packagePeriodLabel(confirmPkg) : ''} بسعر ${confirmPkg?.product.priceString ?? ''} عبر متجر الاختبار. هذه عملية تجريبية ولن يتم خصم أي مبلغ حقيقي.`
                : 'هذه عملية دفع حقيقية.'}
            </Text>
            <View style={styles.modalActions}>
              <View style={{ flex: 1 }}>
                <ActionButton title="إلغاء" secondary onPress={() => setConfirmPkg(null)} testID="cancel-purchase" />
              </View>
              <View style={{ flex: 1 }}>
                <ActionButton title="متابعة" disabled={!isTest} onPress={() => confirmPkg && void doPurchase(confirmPkg)} testID="confirm-purchase" />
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
  overlay: { flex: 1, backgroundColor: 'rgba(20,22,18,0.45)', justifyContent: 'center', padding: 24 },
  modal: { borderRadius: 20, padding: 20, gap: 12, alignItems: 'stretch' },
  modalActions: { flexDirection: 'row-reverse', gap: 10 },
});
