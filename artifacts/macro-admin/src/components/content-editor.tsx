import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, CircleAlert, EyeOff, Megaphone, RefreshCw, Save, Trash2 } from 'lucide-react';
import {
  getGetAdminAppContentQueryKey, useGetAdminAppContent, useUpdateAdminAppContent,
} from '@workspace/api-client-react';
import { adminErrorMessage } from '@/lib/api-error';

type Draft = { enabled: boolean; title: string; message: string; playPromoCode: string };
const empty: Draft = { enabled: false, title: '', message: '', playPromoCode: '' };
const CODE_RE = /^[A-Z0-9-]*$/;

export function ContentEditor() {
  const queryClient = useQueryClient();
  const content = useGetAdminAppContent({ query: { queryKey: getGetAdminAppContentQueryKey(), retry: false } });
  const update = useUpdateAdminAppContent();
  const [draft, setDraft] = useState<Draft>(empty);
  const [baseRevision, setBaseRevision] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [conflict, setConflict] = useState(false);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const server = content.data;
  useEffect(() => {
    if (!server) return;
    if (baseRevision === null || (!dirtyRef.current && !conflict)) {
      setDraft({ enabled: server.enabled, title: server.title, message: server.message, playPromoCode: server.playPromoCode });
      setBaseRevision(server.revision);
    }
  }, [server, baseRevision, conflict]);

  const edit = (patch: Partial<Draft>) => { setDraft((d) => ({ ...d, ...patch })); setDirty(true); setSuccess(''); };
  const remoteChanged = !!server && baseRevision !== null && server.revision !== baseRevision && dirty;

  const save = (next: Draft, okMessage: string) => {
    setError(''); setSuccess('');
    if (baseRevision === null) { setError('لم يتم تحميل المحتوى الحالي بعد.'); return; }
    const body = { ...next, title: next.title.trim(), message: next.message.trim(), playPromoCode: next.playPromoCode.trim() };
    if (body.enabled && (!body.title || !body.message)) { setError('المحتوى المنشور يحتاج عنوانًا ونصًا.'); return; }
    if (!CODE_RE.test(body.playPromoCode)) { setError('رمز Google Play يقبل الأحرف الإنجليزية الكبيرة والأرقام والشرطة فقط.'); return; }
    update.mutate({ data: { revision: baseRevision, ...body } }, {
      onSuccess: (saved) => {
        queryClient.setQueryData(getGetAdminAppContentQueryKey(), saved);
        setDraft({ enabled: saved.enabled, title: saved.title, message: saved.message, playPromoCode: saved.playPromoCode });
        setBaseRevision(saved.revision); setDirty(false); setConflict(false); setSuccess(okMessage);
      },
      onError: (err) => {
        if ((err as { status?: number })?.status === 409) {
          setConflict(true);
          setError('عدّل محرر آخر هذا المحتوى بعد تحميلك له. لم يُحفظ شيء؛ مسودتك ما زالت هنا.');
          void content.refetch();
        } else setError(adminErrorMessage(err, 'تعذر حفظ المحتوى. تحقق من الاتصال وحاول مجددًا.'));
      },
    });
  };

  const loadLatest = async () => {
    if (dirty && !window.confirm('سيتم استبدال مسودتك غير المحفوظة بأحدث نسخة من الخادم. متابعة؟')) return;
    const res = await content.refetch();
    if (res.data) {
      setDraft({ enabled: res.data.enabled, title: res.data.title, message: res.data.message, playPromoCode: res.data.playPromoCode });
      setBaseRevision(res.data.revision); setDirty(false); setConflict(false); setError(''); setSuccess('تم تحميل أحدث نسخة.');
    }
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save(draft, draft.enabled ? 'تم الحفظ والنشر. يظهر للمستخدمين خلال دقيقة تقريبًا.' : 'تم حفظ المسودة دون نشر.'); };
  const disable = () => save({ ...draft, enabled: false }, 'تم إيقاف النشر. يختفي من التطبيق خلال دقيقة تقريبًا.');
  const clear = () => {
    if (!window.confirm('حذف المحتوى بالكامل وإيقاف نشره؟ لا يمكن التراجع.')) return;
    save(empty, 'تم حذف المحتوى. يختفي من التطبيق خلال دقيقة تقريبًا.');
  };

  const busy = update.isPending || baseRevision === null || conflict;
  const codeInvalid = !CODE_RE.test(draft.playPromoCode.trim());

  return (
    <section className="panel content-panel">
      <div className="panel-heading"><div className="heading-icon coral"><Megaphone size={18} /></div><div><h2>محتوى داخل التطبيق</h2><p>بطاقة تظهر في صفحة الملف الشخصي دون تحديث التطبيق</p></div>
        <span className={`content-badge ${server?.enabled ? 'on' : ''}`}>{content.isLoading ? '...' : server?.enabled ? 'منشور الآن' : 'غير منشور'}</span></div>
      {content.isLoading ? <div className="campaign-skeletons"><div className="campaign-skeleton"><i /><div><b /><span /><small /></div></div></div>
        : content.isError && baseRevision === null ? <div className="center-state"><span className="center-state-icon"><CircleAlert /></span><strong>تعذر تحميل المحتوى</strong><p>{adminErrorMessage(content.error, 'تحقق من الاتصال.')}</p><button className="text-action" onClick={() => content.refetch()}>إعادة المحاولة</button></div>
        : <form className="compose-form" onSubmit={onSubmit}>
          <label className="content-toggle"><input type="checkbox" checked={draft.enabled} onChange={(e) => edit({ enabled: e.target.checked })} data-testid="toggle-content-enabled" /> نشر للمستخدمين <span>عند الحفظ</span></label>
          <label htmlFor="content-title">العنوان <span>إلزامي عند النشر</span></label>
          <input id="content-title" data-testid="input-content-title" value={draft.title} maxLength={120} onChange={(e) => edit({ title: e.target.value })} placeholder="مثال: عرض لمشتركي ماكروز برو" />
          <div className="counter-row"><span /><span>{draft.title.length} / ١٢٠</span></div>
          <label htmlFor="content-message">النص <span>إلزامي عند النشر</span></label>
          <textarea id="content-message" data-testid="input-content-message" value={draft.message} maxLength={2000} rows={4} onChange={(e) => edit({ message: e.target.value })} placeholder="تحديث مفيد أو تفاصيل عرض متاح عبر Google Play..." />
          <div className="counter-row"><span /><span>{draft.message.length} / ٢٠٠٠</span></div>
          <label htmlFor="content-code">رمز Google Play الترويجي <span>اختياري، رمز أنشأته مسبقًا في Play Console</span></label>
          <input id="content-code" dir="ltr" data-testid="input-content-code" value={draft.playPromoCode} maxLength={100} onChange={(e) => edit({ playPromoCode: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="SPRING-2025" />
          {codeInvalid && <div className="inline-error"><CircleAlert size={16} />يُسمح بالأحرف A-Z والأرقام والشرطة فقط.</div>}
          <div className="delivery-note content-note"><span className="note-mark"><CircleAlert size={15} /></span><p><strong>تنبيه</strong> هذه اللوحة لا تنشئ خصومات ولا تغيّر الأسعار ولا تمنح اشتراكًا. تعرض فقط رمزًا موجودًا؛ أهلية المستخدم والسعر النهائي تحددهما Google Play عند الاسترداد.</p></div>
          {remoteChanged && !conflict && <div className="inline-error" role="status"><CircleAlert size={16} />تغيّر المحتوى على الخادم أثناء تحريرك. احفظ لترى إن كان هناك تعارض، أو حمّل أحدث نسخة.</div>}
          {error && <div className="inline-error" role="alert"><CircleAlert size={16} />{error}</div>}
          {conflict && <button type="button" className="button content-secondary" onClick={loadLatest} data-testid="button-content-reload"><RefreshCw size={15} /> تحميل أحدث نسخة (تستبدل مسودتك)</button>}
          {success && <div className="inline-success" role="status"><Check size={16} />{success}</div>}
          <div className="compose-bottom">
            <span className="audience-note">{dirty ? 'تغييرات غير محفوظة' : `النسخة ${baseRevision ?? '—'}`}</span>
            <div className="content-actions">
              <button type="button" className="button content-danger" onClick={clear} disabled={busy} data-testid="button-content-clear"><Trash2 size={15} /> حذف</button>
              <button type="button" className="button content-secondary" onClick={disable} disabled={busy || !server?.enabled} data-testid="button-content-disable"><EyeOff size={15} /> إيقاف النشر</button>
              <button type="submit" className="button button-primary" disabled={busy || codeInvalid} data-testid="button-content-save">{update.isPending ? <><span className="mini-spinner" /> جارٍ الحفظ...</> : <>حفظ <Save size={15} /></>}</button>
            </div>
          </div>
        </form>}
    </section>
  );
}
