'use no memo';
import { tx, useUiLanguage } from '@/lib/i18n';
import { useAuth } from '@clerk/expo';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { getSubscriptionStatus } from '@workspace/api-client-react';
import Purchases, {
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type PurchasesOffering,
  type PurchasesPackage,
} from 'react-native-purchases';

import { billingConfig, purchaseReadinessError } from './billing-config';
import { SubscriptionCheckTimeout, withSubscriptionDeadline } from './subscription-deadline';
import { verificationMessage, type VerificationIssue } from './subscription-verification';

export const ENTITLEMENT_ID = 'macro_pro';
export const OFFERING_ID = 'macro_pro';

export const REVENUECAT_MODE: 'test' | 'live' = process.env.EXPO_PUBLIC_REVENUECAT_MODE === 'live' ? 'live' : 'test';
export const PLAY_SANDBOX_TESTING =
  Platform.OS === 'android' && process.env.EXPO_PUBLIC_REVENUECAT_PLAY_SANDBOX_TESTING === 'true';
const billing = billingConfig({
  mode: REVENUECAT_MODE,
  platform: Platform.OS,
  development: __DEV__,
  testKey: process.env.EXPO_PUBLIC_REVENUECAT_TEST_API_KEY,
  androidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY,
  iosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY,
});
const API_KEY = billing.key;

export type ServerStatus = {
  configured: boolean;
  mode: 'test' | 'live';
  active: boolean;
  expiresAt: string | null;
  verificationIssue?: VerificationIssue;
};

export type ServerState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; status: ServerStatus }
  | { kind: 'signedOut' }
  | { kind: 'unavailable' }
  | { kind: 'offline' }
  | { kind: 'error'; message: string };

export type SdkState = 'notConfigured' | 'signedOut' | 'configuring' | 'ready' | 'error';

export type PurchaseOutcome =
  | { kind: 'verified' }
  | { kind: 'pending' }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string }
  | { kind: 'stale' };

type Ctx = {
  userId: string | null;
  sdkState: SdkState;
  sdkError: string | null;
  offering: PurchasesOffering | null;
  offeringsLoading: boolean;
  offeringsError: string | null;
  server: ServerState;
  managementUrl: string | null;
  busy: 'purchase' | 'restore' | null;
  refreshOfferings: () => Promise<void>;
  refreshServerStatus: () => Promise<ServerState>;
  purchase: (pkg: PurchasesPackage) => Promise<PurchaseOutcome>;
  restore: () => Promise<PurchaseOutcome>;
};

const SubscriptionContext = createContext<Ctx | null>(null);

let configuredOnce = false;
let sdkUserId: string | null = null;
// Latest owner requested by the app; queued identity ops always reconcile to this value.
let desiredOwner: string | null = null;
let sdkQueue: Promise<void> = Promise.resolve();

/** Serialize every SDK identity operation so late calls cannot overwrite the current identity. */
function enqueueSdk<T>(op: () => Promise<T>): Promise<T> {
  const run = sdkQueue.then(op, op);
  sdkQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Bring the SDK identity in line with desiredOwner. Runs inside the queue. */
async function reconcileIdentity(): Promise<string | null> {
  const target = desiredOwner;
  if (!target) {
    if (configuredOnce && sdkUserId) {
      sdkUserId = null;
      try {
        await Purchases.logOut();
      } catch {
        // already anonymous or offline; purchases stay blocked without an owner
      }
    }
    return null;
  }
  if (!configuredOnce) {
    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey: API_KEY, appUserID: target });
    configuredOnce = true;
    sdkUserId = target;
  } else if (sdkUserId !== target) {
    sdkUserId = null;
    await Purchases.logIn(target);
    sdkUserId = target;
  }
  return target;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string') {
    return (e as { message: string }).message;
  }
  return tx('حدث خطأ غير متوقع');
}

function isCancelled(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const err = e as { userCancelled?: boolean; code?: string };
  return err.userCancelled === true || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

function isNetworkError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const err = e as { code?: string; message?: string };
  return err.code === PURCHASES_ERROR_CODE.NETWORK_ERROR || /network|fetch/i.test(err.message ?? '');
}

function offeringsErrorMessage(e: unknown): string {
  if (isNetworkError(e)) return tx('لا يوجد اتصال بالإنترنت. تحقق من الاتصال ثم حدّث الخطط.');
  const message = errorMessage(e);
  if (/configuration|product|store|offering/i.test(message)) {
    return tx('عروض المتجر غير جاهزة لهذه النسخة. تحقّق من ربط منتجات الاشتراك بالعرض الحالي في RevenueCat، ثم حدّث الخطط.');
  }
  return tx('تعذّر تحميل خطط الاشتراك من المتجر. حاول مرة أخرى بعد قليل.');
}

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  useUiLanguage();
  const { isSignedIn, userId: clerkUserId, getToken } = useAuth();
  const userId = isSignedIn ? clerkUserId ?? null : null;

  const [sdkState, setSdkState] = useState<SdkState>(API_KEY ? 'signedOut' : 'notConfigured');
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
  const [offeringsLoading, setOfferingsLoading] = useState(false);
  const [offeringsError, setOfferingsError] = useState<string | null>(null);
  const [server, setServer] = useState<ServerState>({ kind: 'idle' });
  const [managementUrl, setManagementUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<'purchase' | 'restore' | null>(null);

  // Owner generation: every async result checks it is still for the current owner.
  const genRef = useRef(0);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const txLockRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      genRef.current += 1;
      abortRef.current?.abort();
    };
  }, []);
  const ownerRef = useRef<string | null>(null);
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const fetchServer = useCallback(async (gen: number): Promise<ServerState> => {
    const stale = () => gen !== genRef.current || !mountedRef.current;
    if (!ownerRef.current) return { kind: 'signedOut' };
    setServer({ kind: 'loading' });
    let result: ServerState;
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    const superseded = () => stale() || abortRef.current !== controller;
    try {
      const body = await withSubscriptionDeadline(async () => {
        const token = await getTokenRef.current();
        if (superseded() || controller.signal.aborted || !token) return null;
        return getSubscriptionStatus({
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        });
      }, () => controller.abort());
      if (superseded()) return { kind: 'idle' };
      if (!body) {
        result = { kind: 'signedOut' };
      } else {
        result = {
          kind: 'ok',
          status: {
            configured: body.configured === true,
            mode: body.mode === 'live' ? 'live' : 'test',
            active: body.active === true,
            expiresAt: typeof body.expiresAt === 'string' ? body.expiresAt : null,
            verificationIssue: body.verificationIssue ?? 'none',
          },
        };
      }
    } catch (e) {
      if (superseded()) return { kind: 'idle' };
      const status = e && typeof e === 'object' && 'status' in e ? (e as { status?: unknown }).status : undefined;
      if (e instanceof SubscriptionCheckTimeout) result = { kind: 'error', message: e.message };
      else if (controller.signal.aborted) return { kind: 'idle' };
      else if (status === 401) result = { kind: 'signedOut' };
      else if (status === 503) result = { kind: 'unavailable' };
      else if (typeof status === 'number') result = { kind: 'error', message: tx('تعذر التحقق ({0})', status) };
      else result = isNetworkError(e) || e instanceof TypeError ? { kind: 'offline' } : { kind: 'error', message: errorMessage(e) };
    }
    if (superseded()) return { kind: 'idle' };
    setServer(result);
    return result;
  }, []);

  const loadOfferings = useCallback(async (gen: number) => {
    setOfferingsLoading(true);
    setOfferingsError(null);
    try {
      const offerings = await Purchases.getOfferings();
      if (gen !== genRef.current || !mountedRef.current) return;
      // Never fall back to a scaffold offering with unapproved products/prices.
      setOffering(offerings.all[OFFERING_ID] ?? null);
    } catch (e) {
      if (gen !== genRef.current || !mountedRef.current) return;
      setOfferingsError(offeringsErrorMessage(e));
    } finally {
      if (gen === genRef.current && mountedRef.current) setOfferingsLoading(false);
    }
  }, []);

  const loadManagementUrl = useCallback(async (gen: number) => {
    try {
      const info = await Purchases.getCustomerInfo();
      if (gen !== genRef.current || !mountedRef.current) return;
      const url = info.managementURL;
      setManagementUrl(url && /^https?:\/\//.test(url) ? url : null);
    } catch {
      if (gen === genRef.current && mountedRef.current) setManagementUrl(null);
    }
  }, []);

  // Configure once with signed-in user; switch via logIn; logOut on sign-out.
  useEffect(() => {
    const gen = ++genRef.current;
    ownerRef.current = userId;
    setOffering(null);
    setManagementUrl(null);
    setBusy(null);
    setSdkError(null);
    setServer({ kind: userId ? 'idle' : 'signedOut' });

    if (!API_KEY) {
      setSdkState('notConfigured');
      setSdkError(billing.error);
      if (userId) void fetchServer(gen);
      return;
    }
    desiredOwner = userId;
    abortRef.current?.abort();
    txLockRef.current = false;
    if (!userId) {
      setSdkState('signedOut');
      void enqueueSdk(reconcileIdentity);
      return;
    }

    setSdkState('configuring');
    void (async () => {
      try {
        const applied = await enqueueSdk(reconcileIdentity);
        if (gen !== genRef.current || !mountedRef.current || applied !== userId) return;
        setSdkState('ready');
        await Promise.all([loadOfferings(gen), loadManagementUrl(gen), fetchServer(gen)]);
      } catch (e) {
        if (gen !== genRef.current || !mountedRef.current) return;
        setSdkState('error');
        setSdkError(errorMessage(e));
        void fetchServer(gen);
      }
    })();
  }, [userId, fetchServer, loadOfferings, loadManagementUrl]);

  const refreshOfferings = useCallback(async () => {
    const gen = genRef.current;
    if (sdkState !== 'ready') return;
    await Promise.all([loadOfferings(gen), loadManagementUrl(gen)]);
  }, [sdkState, loadOfferings, loadManagementUrl]);

  const refreshServerStatus = useCallback(() => fetchServer(genRef.current), [fetchServer]);

  // Refresh store prices and server access when returning from Play or resuming.
  // Do not restart an in-flight purchase or restore operation.
  useEffect(() => {
    let previous = AppState.currentState;
    const listener = AppState.addEventListener('change', (next) => {
      const resumed = next === 'active' && previous !== 'active';
      previous = next;
      if (!resumed || !userId || txLockRef.current) return;
      const gen = genRef.current;
      void fetchServer(gen);
      if (sdkState === 'ready') {
        void loadOfferings(gen);
        void loadManagementUrl(gen);
      }
    });
    return () => listener.remove();
  }, [userId, sdkState, fetchServer, loadOfferings, loadManagementUrl]);

  // Poll server after a store transaction; server decides, never SDK customerInfo.
  const verifyWithServer = useCallback(async (gen: number): Promise<PurchaseOutcome> => {
    const delays = [0, 1500, 3000, 5000];
    for (const d of delays) {
      if (d) await sleep(d);
      if (gen !== genRef.current || !mountedRef.current) return { kind: 'stale' };
      const s = await fetchServer(gen);
      if (gen !== genRef.current || !mountedRef.current) return { kind: 'stale' };
      if (s.kind === 'ok' && s.status.active) return { kind: 'verified' };
      if (s.kind === 'ok') {
        const message = verificationMessage(s.status.verificationIssue);
        if (message) return { kind: 'error', message };
      }
      if (s.kind === 'signedOut') return { kind: 'error', message: tx('انتهت جلستك، سجّل الدخول مجددًا') };
    }
    return { kind: 'pending' };
  }, [fetchServer]);

  const runTransaction = useCallback(
    async (kind: 'purchase' | 'restore', op: () => Promise<unknown>): Promise<PurchaseOutcome> => {
      if (txLockRef.current) return { kind: 'error', message: tx('هناك عملية جارية بالفعل') };
      const gen = genRef.current;
      const owner = ownerRef.current;
      if (!owner || sdkState !== 'ready') {
        return { kind: 'error', message: tx('سجّل الدخول أولًا لإتمام العملية') };
      }
      txLockRef.current = true;
      const isStale = () => gen !== genRef.current || !mountedRef.current || ownerRef.current !== owner;
      setBusy(kind);
      try {
        // Wait for pending identity ops, then confirm the SDK identity is this owner.
        const sdkId = await enqueueSdk(async () => (desiredOwner === owner ? Purchases.getAppUserID() : null));
        if (isStale()) return { kind: 'stale' };
        if (sdkId !== owner || sdkUserId !== owner) {
          return { kind: 'error', message: tx('هوية المتجر لا تطابق حسابك الحالي. أعد المحاولة بعد لحظات.') };
        }
        if (kind === 'purchase') {
          const currentServer = await fetchServer(gen);
          if (isStale()) return { kind: 'stale' };
          if (currentServer.kind === 'ok') {
            const issue = verificationMessage(currentServer.status.verificationIssue);
            if (issue) return { kind: 'error', message: issue };
            if (currentServer.status.active) return { kind: 'verified' };
          }
          const readinessError = purchaseReadinessError(REVENUECAT_MODE, currentServer, {
            platform: Platform.OS,
            allowPlaySandboxTesting: PLAY_SANDBOX_TESTING,
          });
          if (readinessError) return { kind: 'error', message: readinessError };
          // SDK data may prevent a duplicate checkout, but can never unlock AI.
          // An already-owned receipt must be rechecked by the server instead.
          const existing = await Purchases.getCustomerInfo();
          if (isStale()) return { kind: 'stale' };
          if (existing.entitlements.active[ENTITLEMENT_ID]?.isActive) {
            return await verifyWithServer(gen);
          }
        }
        await op();
        if (isStale()) return { kind: 'stale' };
        void loadManagementUrl(gen);
        return await verifyWithServer(gen);
      } catch (e) {
        if (isStale()) return { kind: 'stale' };
        if (isCancelled(e)) return { kind: 'cancelled' };
        return { kind: 'error', message: isNetworkError(e) ? tx('لا يوجد اتصال بالإنترنت') : errorMessage(e) };
      } finally {
        if (gen === genRef.current) txLockRef.current = false;
        if (gen === genRef.current && mountedRef.current) setBusy(null);
      }
    },
    [sdkState, verifyWithServer, loadManagementUrl, fetchServer],
  );

  const purchase = useCallback(
    (pkg: PurchasesPackage) => runTransaction('purchase', () => Purchases.purchasePackage(pkg)),
    [runTransaction],
  );
  const restore = useCallback(() => runTransaction('restore', () => Purchases.restorePurchases()), [runTransaction]);

  const value = useMemo<Ctx>(
    () => ({
      userId,
      sdkState,
      sdkError,
      offering,
      offeringsLoading,
      offeringsError,
      server,
      managementUrl,
      busy,
      refreshOfferings,
      refreshServerStatus,
      purchase,
      restore,
    }),
    [userId, sdkState, sdkError, offering, offeringsLoading, offeringsError, server, managementUrl, busy, refreshOfferings, refreshServerStatus, purchase, restore],
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription(): Ctx {
  useUiLanguage();
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscription must be used within SubscriptionProvider');
  return ctx;
}

export const isExpoGoPreview = Platform.OS !== 'web' && !!(globalThis as { expo?: { modules?: { ExpoGo?: unknown } } }).expo?.modules?.ExpoGo;

export function packagePeriodLabel(pkg: PurchasesPackage): string {
  switch (pkg.packageType) {
    case 'MONTHLY':
      return tx('شهري');
    case 'ANNUAL':
      return tx('سنوي');
    default:
      return pkg.product.title;
  }
}
