import { CircleAlert, MessageSquareText, RefreshCw } from 'lucide-react';
import {
  getGetAdminAppFeedbackQueryKey,
  useGetAdminAppFeedback,
} from '@workspace/api-client-react';
import { adminErrorMessage } from '@/lib/api-error';

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(date);
}

export function AppFeedbackPage() {
  const feedback = useGetAdminAppFeedback({
    query: {
      queryKey: getGetAdminAppFeedbackQueryKey(),
      refetchInterval: 30_000,
      retry: false,
    },
  });

  return (
    <section className="panel feedback-panel">
      <div className="panel-heading">
        <div className="heading-icon sage"><MessageSquareText size={18} /></div>
        <div>
          <h2>ملاحظات التطبيق</h2>
          <p>رسائل المستخدمين المحفوظة مع نوع الجهاز ونسخة التطبيق.</p>
        </div>
        <button
          className="icon-refresh"
          type="button"
          onClick={() => void feedback.refetch()}
          disabled={feedback.isFetching}
          aria-label="تحديث الملاحظات"
        >
          <RefreshCw size={16} className={feedback.isFetching ? 'spin' : ''} />
        </button>
      </div>
      {feedback.isLoading ? (
        <div className="access-state" role="status">جارٍ تحميل الملاحظات…</div>
      ) : feedback.isError ? (
        <div className="access-state" role="alert">
          <span className="center-state-icon"><CircleAlert /></span>
          <strong>تعذر تحميل الملاحظات</strong>
          <p>{adminErrorMessage(feedback.error, 'تحقق من اتصالك ثم أعد المحاولة.')}</p>
          <button className="text-action" type="button" onClick={() => void feedback.refetch()}>إعادة المحاولة</button>
        </div>
      ) : !feedback.data?.length ? (
        <div className="empty-state">
          <span className="empty-icon"><MessageSquareText size={20} /></span>
          <strong>لا توجد ملاحظات بعد</strong>
          <p>ستظهر هنا الملاحظات التي يرسلها المستخدمون من التطبيق.</p>
        </div>
      ) : (
        <div className="feedback-list">
          {feedback.data.map((item) => (
            <article className="feedback-item" key={item.id} data-testid={`feedback-item-${item.id}`}>
              <div className="feedback-meta">
                <span className="feedback-platform">{item.platform === 'android' ? 'Android' : 'iOS'}</span>
                <span className="feedback-version">نسخة {item.appVersion}</span>
                <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
              </div>
              <p>{item.message}</p>
            </article>
          ))}
        </div>
      )}
      <div className="feedback-privacy">
        لا تُخزَّن هوية المستخدم أو سجل وجباته ضمن هذه الملاحظات. تظهر أحدث 100 ملاحظة.
      </div>
    </section>
  );
}
