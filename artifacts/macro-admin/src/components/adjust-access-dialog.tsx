import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, CircleAlert, X } from 'lucide-react';
import { useAdjustAdminUserAccess, type AdminUser } from '@workspace/api-client-react';
import { adminErrorMessage } from '@/lib/api-error';

export function AdjustAccessDialog({ user, onClose, onSaved }: {
  user: AdminUser;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [action, setAction] = useState<'add' | 'remove' | 'reset'>('add');
  const [days, setDays] = useState('7');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const mutation = useAdjustAdminUserAccess();
  const dialog = useRef<HTMLElement>(null);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const providerUnavailable = user.subscription.status === 'unavailable';
  const count = Number(days);
  const valid = Number.isInteger(count) && count >= 1 && count <= 365;
  const now = Date.now();
  const current = user.subscription.expiresAt ? Date.parse(user.subscription.expiresAt) : now;
  const preview = new Date(Math.max(now, Math.max(now, current) + (action === 'remove' ? -1 : 1) * count * 86_400_000));
  const format = (value: string | Date) => new Date(value).toLocaleString('ar-SA');

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    return () => previous?.focus();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mutation.isPending || conflict) return;
    if (reason.trim().length < 3 || (action !== 'reset' && !valid)) {
      setError('اكتب سببًا من ٣ أحرف على الأقل وعددًا صحيحًا من ١ إلى ٣٦٥ يومًا.');
      if (reason.trim().length < 3) reasonField.current?.focus();
      return;
    }
    if (action === 'remove' && !confirmed) { setError('أكد موافقتك على تقليل وصول العضو.'); return; }
    setError('');
    mutation.mutate({
      userId: user.userId,
      data: {
        action: action === 'reset' ? 'reset' : 'adjust',
        deltaDays: action === 'reset' ? 0 : action === 'remove' ? -count : count,
        reason: reason.trim(), revision: user.subscription.adjustmentRevision,
        expectedExpiresAt: user.subscription.expiresAt,
      },
    }, {
      onSuccess: (result) => onSaved(result.adjusted
        ? `تم تعديل وصول ${user.name || user.email}. تاريخ الانتهاء: ${result.expiresAt ? format(result.expiresAt) : 'غير نشط'}.`
        : 'تم إلغاء التعديل الإداري والرجوع لحالة RevenueCat الحالية.'),
      onError: (failure) => {
        // Disabling a focused fieldset can send focus to BODY. Keep keyboard
        // dismissal and the focus trap working in the conflict/error state.
        dialog.current?.focus();
        setError(adminErrorMessage(failure, 'تعذر حفظ التعديل. أغلق النافذة وحدّث القائمة قبل المحاولة.'));
        if ((failure as { status?: number }).status === 409) setConflict(true);
      },
    });
  };

  return <div className="grant-overlay" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget && !mutation.isPending) onClose();
  }}>
    <section className="grant-dialog adjust-dialog" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="adjust-title" dir="rtl"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !mutation.isPending) onClose();
        if (event.key === 'Tab') {
          const targets = dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select, textarea, [tabindex="0"]');
          if (!targets?.length) return;
          const first = targets[0], last = targets[targets.length - 1];
          if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }}>
      <button className="dialog-close" type="button" onClick={onClose} disabled={mutation.isPending} aria-label="إغلاق"><X size={18} /></button>
      <div className="dialog-mark"><CalendarDays size={20} /></div>
      <h2 id="adjust-title">تعديل أيام الاشتراك</h2>
      <p className="grant-member" dir="ltr">{user.email}</p>
      <p>الانتهاء الحالي: {user.subscription.expiresAt ? format(user.subscription.expiresAt) : 'لا يوجد وصول فعال'}</p>
      <form onSubmit={submit}>
        <fieldset disabled={mutation.isPending || conflict}>
          <label htmlFor="adjust-action">نوع التعديل</label>
          <select id="adjust-action" value={action} onChange={(event) => { setAction(event.target.value as typeof action); setConfirmed(false); setError(''); }}>
            <option value="add">زيادة الأيام</option>
            {!providerUnavailable && <option value="remove" disabled={!user.subscription.active}>تقليل الأيام</option>}
            {user.subscription.adjusted && !providerUnavailable && <option value="reset">إلغاء التعديل والرجوع لحالة المتجر</option>}
          </select>
          {action !== 'reset' && <>
            <label htmlFor="adjust-days">عدد الأيام</label>
            <div className="number-field"><input id="adjust-days" type="number" min={1} max={365} step={1} value={days} onChange={(event) => setDays(event.target.value)} required /><span>يوم</span></div>
            {!valid && <p className="inline-error" role="alert">أدخل عددًا صحيحًا من ١ إلى ٣٦٥ يومًا.</p>}
            {valid && <p role="status">الانتهاء بعد التعديل: <strong>{format(preview)}</strong>{action === 'remove' && preview.getTime() <= now && ' — سيتوقف الوصول فورًا'}</p>}
          </>}
          <div className="coupon-note"><CircleAlert size={15} /><p>{providerUnavailable
            ? 'تعذر التحقق من اشتراك Google Play لهذا العضو. يمكنك إضافة أيام داخل التطبيق؛ لن يؤدي ذلك إلى تقليل مدة متجر Play إذا كان لديه اشتراك قائم. لا يمكن تقليل الأيام أو إعادة الضبط قبل عودة التحقق.'
            : 'يغيّر هذا وصول برو والذكاء الاصطناعي داخل التطبيق فقط. لا يغيّر المدفوعات أو التجديد التلقائي أو الاسترداد في Google Play. يبقى تاريخ التعديل معتمدًا حتى تلغيه، حتى لو تجدد اشتراك المتجر أو استُردت قسيمة.'}</p></div>
          {action === 'remove' && <label className="content-toggle"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} required /> أؤكد تقليل وصول هذا العضو مع بقاء فوترة المتجر كما هي</label>}
          <label htmlFor="adjust-reason">سبب التعديل</label>
          <textarea id="adjust-reason" ref={reasonField} rows={2} maxLength={200} value={reason} onChange={(event) => { setReason(event.target.value); setError(''); }} aria-describedby="adjust-reason-hint" aria-invalid={!!error && reason.trim().length < 3} aria-required="true" />
          <small id="adjust-reason-hint" className="field-hint">سبب من ٣ أحرف على الأقل مطلوب لحفظ التعديل.</small>
        </fieldset>
        {error && <div className="inline-error" role="alert"><CircleAlert size={16} />{error}</div>}
        <div className="grant-actions">
          <button className="button coupon-secondary" type="button" onClick={onClose} disabled={mutation.isPending}>إغلاق</button>
          <button className="button button-primary" type="submit" disabled={mutation.isPending || conflict || (action !== 'reset' && !valid) || (action === 'remove' && !confirmed)}>
            {mutation.isPending ? 'جارٍ الحفظ...' : action === 'reset' ? 'إلغاء التعديل الإداري' : 'حفظ التعديل'}
          </button>
        </div>
      </form>
    </section>
  </div>;
}
