import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays, Check, ChevronLeft, CircleAlert, KeyRound, RefreshCw,
  Search, ShieldCheck, TicketPercent, UsersRound, X,
} from 'lucide-react';
import {
  getGetAdminAccessCouponQueryKey, getGetAdminUsersQueryKey,
  useGetAdminAccessCoupon, useGetAdminUsers, useGrantAdminUserAccess,
  useUpdateAdminAccessCoupon,
} from '@workspace/api-client-react';
import type { AdminAccessCoupon, AdminUser } from '@workspace/api-client-react';
import { adminErrorMessage } from '@/lib/api-error';
import { AdjustAccessDialog } from './adjust-access-dialog';

const PAGE_SIZE = 20;
const COUPON_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCouponCode(): string {
  if (!globalThis.crypto?.getRandomValues) throw new Error('Secure random generation is unavailable');
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => COUPON_CODE_ALPHABET[value & 31]).join('');
}

type CouponDraft = Pick<AdminAccessCoupon, 'enabled' | 'code' | 'durationDays' | 'maxRedemptions' | 'expiresAt'>;
const couponDraft = (coupon: AdminAccessCoupon): CouponDraft => ({
  enabled: coupon.enabled, code: coupon.code, durationDays: coupon.durationDays,
  maxRedemptions: coupon.maxRedemptions, expiresAt: coupon.expiresAt,
});

export function UsersAccessPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [adjustUser, setAdjustUser] = useState<AdminUser | null>(null);
  const [grantDays, setGrantDays] = useState('30');
  const [grantReason, setGrantReason] = useState('');
  const [grantError, setGrantError] = useState('');
  const [grantSuccess, setGrantSuccess] = useState('');
  const [draft, setDraft] = useState<CouponDraft | null>(null);
  const [revision, setRevision] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setOffset(0);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [search]);

  const userParams = useMemo(() => ({
    query: debouncedSearch || undefined,
    offset,
    limit: PAGE_SIZE,
  }), [debouncedSearch, offset]);
  const users = useGetAdminUsers(userParams, {
    query: { queryKey: getGetAdminUsersQueryKey(userParams), retry: false, refetchInterval: 60_000, refetchOnMount: 'always' },
  });
  const coupon = useGetAdminAccessCoupon({
    query: { queryKey: getGetAdminAccessCouponQueryKey(), retry: false },
  });
  const grant = useGrantAdminUserAccess();
  const updateCoupon = useUpdateAdminAccessCoupon();
  const serverCoupon = coupon.data;

  useEffect(() => {
    if (!serverCoupon) return;
    if (revision === null || (!dirty && !conflict)) {
      setDraft(couponDraft(serverCoupon));
      setRevision(serverCoupon.revision);
    }
  }, [serverCoupon, revision, dirty, conflict]);

  const submitGrant = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedUser) return;
    setGrantError('');
    setGrantSuccess('');
    grant.mutate({
      userId: selectedUser.userId,
      data: { durationDays: Number(grantDays), reason: grantReason.trim() },
    }, {
      onSuccess: (result) => {
        setGrantSuccess(`تم منح ${result.durationDays} يومًا. ينتهي الوصول في ${formatDate(result.expiresAt)}.`);
        setGrantReason('');
        setSelectedUser(null);
        void queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() });
      },
       onError: (error) => {
         setGrantError(adminErrorMessage(error, 'تعذر منح الوصول. حدّث حالة العضو قبل إعادة المحاولة.'));
         void queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() });
       },
    });
  };

  const changeCoupon = (patch: Partial<CouponDraft>) => {
    setDraft((current) => current ? { ...current, ...patch } : current);
    setDirty(true);
    setCouponSuccess('');
  };
  const couponCodeValid = !!draft
    && /^[A-Z0-9-]{4,32}$/.test(draft.code.trim())
    && (!draft.enabled || draft.code.trim().length >= 12);
  const couponChangedRemotely = !!serverCoupon && revision !== null && serverCoupon.revision !== revision && dirty;
  const saveCoupon = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || revision === null) return;
    setCouponError('');
    setCouponSuccess('');
    if (!couponCodeValid) {
      setCouponError(draft.enabled && draft.code.trim().length < 12
        ? 'عند تفعيل الرمز، استخدم 12 خانة على الأقل.'
        : 'استخدم من ٤ إلى ٣٢ حرفًا إنجليزيًا كبيرًا أو رقمًا أو شرطة.');
      return;
    }
    updateCoupon.mutate({
      data: {
        enabled: draft.enabled,
        code: draft.code.trim(),
        durationDays: Number(draft.durationDays),
        maxRedemptions: Number(draft.maxRedemptions),
        expiresAt: draft.expiresAt || null,
        revision,
      },
    }, {
      onSuccess: (saved) => {
        queryClient.setQueryData(getGetAdminAccessCouponQueryKey(), saved);
        void queryClient.invalidateQueries({ queryKey: getGetAdminAccessCouponQueryKey() });
        setDraft(couponDraft(saved));
        setRevision(saved.revision);
        setDirty(false);
        setConflict(false);
        setCouponSuccess(saved.enabled ? 'تم حفظ الرمز وتفعيله.' : 'تم حفظ الرمز وإيقافه عن الاسترداد.');
      },
      onError: (error) => {
        if ((error as { status?: number })?.status === 409) {
          setConflict(true);
          setCouponError('تغيّرت إعدادات الرمز بعد تحميلك لها. لم يُحفظ شيء، ومسودتك ما زالت هنا.');
          void coupon.refetch();
        } else setCouponError(adminErrorMessage(error, 'تعذر حفظ إعدادات الرمز. حاول مجددًا.'));
      },
    });
  };
  const loadLatestCoupon = async () => {
    if (dirty && !window.confirm('سيتم استبدال التغييرات غير المحفوظة بأحدث إعدادات الرمز. متابعة؟')) return;
    const result = await coupon.refetch();
    if (result.data) {
      setDraft(couponDraft(result.data));
      setRevision(result.data.revision);
      setDirty(false);
      setConflict(false);
      setCouponError('');
      setCouponSuccess('تم تحميل أحدث إعدادات الرمز.');
    }
  };
  const openGrant = (user: AdminUser) => {
    setSelectedUser(user);
    setGrantDays('30');
    setGrantReason('');
    setGrantError('');
    setGrantSuccess('');
  };

  const page = users.data;
  const pageStart = page && page.total ? page.offset + 1 : 0;
  const pageEnd = page ? Math.min(page.offset + page.users.length, page.total) : 0;
  return (
    <div className="access-layout">
      <section className="panel users-panel">
        <div className="panel-heading users-heading">
          <div className="heading-icon sage"><UsersRound size={18} /></div>
          <div><h2>الأعضاء والاشتراكات</h2><p>بيانات الحساب والاشتراك واستهلاك الذكاء الاصطناعي</p></div>
          <button className="icon-refresh" type="button" onClick={() => users.refetch()} disabled={users.isFetching} aria-label="تحديث قائمة المستخدمين"><RefreshCw size={16} className={users.isFetching ? 'spin' : ''} /></button>
        </div>
        {grantSuccess && <div className="inline-success" role="status"><Check size={16} />{grantSuccess}</div>}
        <div className="user-tools">
          <label className="user-search"><Search size={17} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالاسم أو البريد الإلكتروني" aria-label="البحث عن مستخدم" /><kbd>بحث</kbd></label>
          {page && <span className="result-count">{page.total.toLocaleString('ar-SA')} عضو</span>}
        </div>
        <div className="ai-spend-note">
          <CircleAlert size={15} />
          <span>المبالغ تقديرية بالدولار حسب أسعار OpenAI العامة، مع تحويل تقريبي للريال. يبدأ التسجيل من تفعيل هذه الميزة؛ لا تتوفر بيانات تاريخية لكل مستخدم.</span>
        </div>
        {users.isLoading ? <UserTableSkeleton />
          : users.isError ? <div className="access-state"><span className="center-state-icon"><CircleAlert /></span><strong>تعذر تحميل الأعضاء</strong><p>{adminErrorMessage(users.error, 'تحقق من اتصالك ثم أعد المحاولة.')}</p><button className="text-action" onClick={() => users.refetch()}>إعادة المحاولة</button></div>
          : !page?.users.length ? <div className="access-empty"><div className="empty-icon"><UsersRound size={19} /></div><strong>{debouncedSearch ? 'لا توجد نتائج مطابقة' : 'لا يوجد أعضاء لعرضهم'}</strong><p>{debouncedSearch ? 'جرّب اسمًا أو بريدًا إلكترونيًا آخر.' : 'ستظهر الحسابات هنا عند توفرها.'}</p>{debouncedSearch && <button className="text-action" onClick={() => setSearch('')}>مسح البحث</button>}</div>
          : <div className="users-table-wrap"><table className="users-table">
               <thead><tr><th>العضو</th><th>الحالة</th><th>نوع الوصول</th><th>الانتهاء</th><th>صرف الذكاء الاصطناعي</th><th><span className="sr-only">إجراء</span></th></tr></thead>
              <tbody>{page.users.map((user) => <tr key={user.userId}>
                <td><div className="member-cell"><span className="member-avatar">{(user.name.trim()[0] || user.email[0] || '؟').toLocaleUpperCase('ar')}</span><div className="member-details"><strong>{user.name || 'بدون اسم'}</strong><span dir="ltr">{user.email}</span></div></div></td>
                <td><AccessStatus user={user} /></td>
                <td><span className={`access-type type-${user.subscription.accessType}`}>{accessTypeLabel(user.subscription.accessType)}</span></td>
                 <td><div className="expiry-cell">{user.subscription.status === 'unavailable' ? 'غير متاح' : user.subscription.expiresAt ? <><span>{formatDate(user.subscription.expiresAt, false)}</span>{user.subscription.periodDays !== null && <small>المدة: {user.subscription.periodDays.toLocaleString('ar-SA')} يوم</small>}{user.subscription.daysRemaining !== null && <small>المتبقي: {user.subscription.daysRemaining.toLocaleString('ar-SA')} يوم</small>}</> : <span className="muted-dash">—</span>}</div></td>
                  <td><AiSpendCell spend={user.aiSpend} /></td>
                <td><button className="grant-button" type="button" onClick={() => { setGrantSuccess(''); setAdjustUser(user); }}><CalendarDays size={14} /> تعديل الأيام</button>
                  {!user.subscription.adjusted && <button className="grant-button" type="button" disabled={user.subscription.status === 'unavailable'} onClick={() => openGrant(user)}><KeyRound size={14} /> منح ترويجي</button>}</td>
              </tr>)}</tbody>
            </table></div>}
        {page && page.total > 0 && <div className="table-pagination">
          <span>عرض {pageStart.toLocaleString('ar-SA')}–{pageEnd.toLocaleString('ar-SA')} من {page.total.toLocaleString('ar-SA')}</span>
          <div><button type="button" aria-label="الصفحة السابقة" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} disabled={offset === 0 || users.isFetching}><ChevronLeft size={16} /></button><button type="button" aria-label="الصفحة التالية" onClick={() => setOffset(offset + PAGE_SIZE)} disabled={offset + PAGE_SIZE >= page.total || users.isFetching}><ChevronLeft size={16} /></button></div>
        </div>}
        <div className="privacy-note"><ShieldCheck size={15} /><span>بيانات الأعضاء خاصة وتظهر ضمن جلسة الإدارة فقط.</span></div>
      </section>

      <section className="panel coupon-panel">
        <div className="panel-heading">
          <div className="heading-icon coral"><TicketPercent size={18} /></div>
          <div><h2>رمز الوصول المجاني</h2><p>رمز واحد يمنح أيامًا مجانية من برو</p></div>
          {serverCoupon && <span className={`content-badge ${serverCoupon.enabled ? 'on' : ''}`}>{serverCoupon.enabled ? 'مفعّل' : 'متوقف'}</span>}
        </div>
        {coupon.isLoading ? <CouponSkeleton />
          : coupon.isError && revision === null ? <div className="access-state"><span className="center-state-icon"><CircleAlert /></span><strong>تعذر تحميل الرمز</strong><p>{adminErrorMessage(coupon.error, 'تحقق من الاتصال وحاول مجددًا.')}</p><button className="text-action" onClick={() => coupon.refetch()}>إعادة المحاولة</button></div>
          : draft && <form className="coupon-form" onSubmit={saveCoupon}>
            <div className="coupon-switch-row">
              <label className="content-toggle"><input type="checkbox" checked={draft.enabled} onChange={(event) => changeCoupon({ enabled: event.target.checked })} /> تفعيل الاسترداد</label>
              <span className="coupon-live"><i className={draft.enabled ? 'is-live' : ''} />{draft.enabled ? 'متاح للمستخدمين' : 'غير متاح'}</span>
            </div>
            <label htmlFor="access-coupon-code">رمز المستخدمين</label>
            <div className="coupon-code-tools">
              <div className="coupon-code-input"><TicketPercent size={16} /><input id="access-coupon-code" dir="ltr" autoCapitalize="characters" maxLength={32} value={draft.code} onChange={(event) => changeCoupon({ code: event.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="MAKROOZ-PRO" required /></div>
              <button className="button coupon-secondary" type="button" disabled={updateCoupon.isPending} onClick={() => {
                try {
                  changeCoupon({ code: generateCouponCode() });
                  setCouponError('');
                } catch {
                  setCouponError('تعذر توليد رمز آمن في هذا المتصفح. أدخل رمزًا عشوائيًا يدويًا.');
                }
              }}><RefreshCw size={14} /> توليد رمز آمن</button>
            </div>
            {!couponCodeValid && draft.code.length > 0 && <small className="field-hint error-hint">{draft.enabled && draft.code.trim().length < 12 ? 'الرمز المفعّل يحتاج 12 خانة على الأقل.' : 'أحرف كبيرة وأرقام وشرطة فقط، من ٤ إلى ٣٢ خانة.'}</small>}
            <div className="field-pair">
              <div><label htmlFor="coupon-days">أيام برو المجانية</label><div className="number-field"><input id="coupon-days" type="number" min="1" max="365" value={draft.durationDays} onChange={(event) => changeCoupon({ durationDays: Number(event.target.value) })} required /><span>يوم</span></div></div>
              <div><label htmlFor="coupon-cap">حد الاسترداد</label><div className="number-field"><input id="coupon-cap" type="number" min="1" max="100000" value={draft.maxRedemptions} onChange={(event) => changeCoupon({ maxRedemptions: Number(event.target.value) })} required /><span>مستخدم</span></div></div>
            </div>
            <label htmlFor="coupon-expiry">تاريخ انتهاء الرمز <span className="optional-label">اختياري</span></label>
            <div className="date-field"><CalendarDays size={16} /><input id="coupon-expiry" type="datetime-local" value={toLocalDateTime(draft.expiresAt)} onChange={(event) => changeCoupon({ expiresAt: event.target.value ? new Date(event.target.value).toISOString() : null })} /></div>
            {serverCoupon && <div className="redemption-meter">
              <div><span>عمليات الاسترداد</span><strong>{serverCoupon.redemptionCount.toLocaleString('ar-SA')} <small>/ {draft.maxRedemptions.toLocaleString('ar-SA')}</small></strong></div>
              <div className="meter-track"><span style={{ transform: `scaleX(${Math.min(1, serverCoupon.redemptionCount / Math.max(1, draft.maxRedemptions))})` }} /></div>
              <small>العدد المتاح يتحدث بعد اكتمال الاسترداد.</small>
            </div>}
            <div className="coupon-note"><CircleAlert size={15} /><p>هذا الرمز يمنح أيامًا مجانية من برو داخل التطبيق، ولا يخفض سعر الشراء عبر Google Play.</p></div>
            {couponChangedRemotely && !conflict && <div className="inline-error" role="status"><CircleAlert size={16} />تغيّرت إعدادات الرمز على الخادم. احفظ للتحقق من التعارض أو حمّل الأحدث.</div>}
            {couponError && <div className="inline-error" role="alert"><CircleAlert size={16} />{couponError}</div>}
            {conflict && <button className="button coupon-secondary" type="button" onClick={loadLatestCoupon}><RefreshCw size={15} /> تحميل الأحدث واستبدال المسودة</button>}
            {couponSuccess && <div className="inline-success" role="status"><Check size={16} />{couponSuccess}</div>}
            <div className="coupon-footer"><span>{dirty ? 'تغييرات غير محفوظة' : `الإصدار ${revision ?? '—'}`}</span><button className="button button-primary" type="submit" disabled={updateCoupon.isPending || revision === null || conflict || !couponCodeValid || draft.durationDays < 1 || draft.durationDays > 365 || draft.maxRedemptions < 1 || draft.maxRedemptions > 100000}>{updateCoupon.isPending ? <><span className="mini-spinner" /> جارٍ الحفظ...</> : <>حفظ إعدادات الرمز <Check size={15} /></>}</button></div>
          </form>}
      </section>

      {adjustUser && <AdjustAccessDialog user={adjustUser} onClose={() => { setAdjustUser(null); void users.refetch(); }} onSaved={(message) => {
        setGrantSuccess(message); setAdjustUser(null);
        void queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() });
      }} />}
      {selectedUser && <div className="grant-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !grant.isPending) setSelectedUser(null); }}>
        <section className="grant-dialog" role="dialog" aria-modal="true" aria-labelledby="grant-title" dir="rtl">
          <button className="dialog-close" type="button" onClick={() => setSelectedUser(null)} aria-label="إغلاق" disabled={grant.isPending}><X size={18} /></button>
          <div className="dialog-mark"><KeyRound size={20} /></div>
          <span className="eyebrow">منح وصول ترويجي</span>
          <h2 id="grant-title">مساعدة عضو</h2>
          <p className="grant-member" dir="ltr">{selectedUser.email}</p>
          <p className="grant-explainer">سيتم التحقق من المنح عبر RevenueCat وإضافة وصول برو لهذا العضو.</p>
          <form onSubmit={submitGrant}>
            <label htmlFor="grant-duration">مدة الوصول</label>
            <div className="number-field"><input id="grant-duration" type="number" min="1" max="365" value={grantDays} onChange={(event) => setGrantDays(event.target.value)} required /><span>يوم</span></div>
            <label htmlFor="grant-reason">سبب المنح</label>
            <textarea id="grant-reason" value={grantReason} onChange={(event) => setGrantReason(event.target.value)} placeholder="مثال: تعويض عن مشكلة في الاشتراك" maxLength={200} minLength={3} rows={3} required />
            <div className="counter-row"><span>ملاحظة داخلية لفريق الدعم</span><span>{grantReason.length} / ٢٠٠</span></div>
            {grantError && <div className="inline-error" role="alert"><CircleAlert size={16} />{grantError}</div>}
            <div className="grant-actions"><button className="button coupon-secondary" type="button" onClick={() => setSelectedUser(null)} disabled={grant.isPending}>إلغاء</button><button className="button button-primary" type="submit" disabled={grant.isPending || !grantReason.trim() || grantReason.trim().length < 3 || Number(grantDays) < 1 || Number(grantDays) > 365}>{grant.isPending ? <><span className="mini-spinner" /> جارٍ التحقق...</> : <>تأكيد المنح <ChevronLeft size={16} /></>}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}

function AccessStatus({ user }: { user: AdminUser }) {
  const { status, active, daysRemaining } = user.subscription;
  if (status === 'unavailable') return <span className="status-pill status-unavailable" title="تعذر التحقق من متجر Play لهذا العضو. يمكنك إضافة أيام من تعديل الأيام؛ يلزم التحقق للتقليل أو المنح الترويجي."><i /> غير متاح</span>;
  if (active) return <span className="status-pill status-active"><i /> نشط{daysRemaining !== null ? ` · ${daysRemaining.toLocaleString('ar-SA')} يوم` : ''}</span>;
  return <span className="status-pill status-inactive"><i /> غير نشط</span>;
}

function AiSpendCell({ spend }: { spend: AdminUser['aiSpend'] }) {
  const currency = (value: number, code: 'USD' | 'SAR') => new Intl.NumberFormat(
    code === 'USD' ? 'en-US' : 'ar-SA',
    { style: 'currency', currency: code, minimumFractionDigits: 4, maximumFractionDigits: 6 },
  ).format(value);
  return (
    <div className="ai-spend-cell">
      <strong>{currency(spend.estimatedUsd, 'USD')}</strong>
      <span>هذا الشهر: {currency(spend.estimatedMonthUsd, 'USD')}</span>
      <small>≈ {currency(spend.estimatedUsd * 3.75, 'SAR')} · {spend.requestCount.toLocaleString('ar-SA')} طلب</small>
      <small>{spend.totalTokens.toLocaleString('ar-SA')} رمز استخدام</small>
      {spend.unpricedRequests > 0 && <small className="ai-unpriced">{spend.unpricedRequests.toLocaleString('ar-SA')} طلب لم تتوفر له تسعيرة</small>}
    </div>
  );
}

function accessTypeLabel(type: AdminUser['subscription']['accessType']) {
  return ({ none: 'بدون وصول', store: 'متجر', promotional: 'ترويجي', combined: 'متعدد', unknown: 'غير معروف', manual: 'تعديل إداري' })[type];
}

function formatDate(value: string, withTime = true) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ar-SA', withTime
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function toLocalDateTime(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function UserTableSkeleton() {
  return <div className="user-skeleton-list" aria-label="جارٍ تحميل الأعضاء">{[0, 1, 2, 3, 4].map((item) => <div key={item}><i /><span /><b /><small /></div>)}</div>;
}

function CouponSkeleton() {
  return <div className="coupon-skeleton" aria-label="جارٍ تحميل إعدادات الرمز"><i /><span /><b /><small /><em /></div>;
}
