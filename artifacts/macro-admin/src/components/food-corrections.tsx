import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAdminFoodCorrectionsQueryKey,
  useApproveAdminFoodCorrection,
  useGetAdminFoodCorrections,
  useRejectAdminFoodCorrection,
} from '@workspace/api-client-react';
import { CircleAlert, RefreshCw } from 'lucide-react';

const valuesLine = (values: { calories: number; protein: number; carbs: number; fat: number } | null) =>
  values
    ? `سعرات ${values.calories} · بروتين ${values.protein} · كارب ${values.carbs} · دهون ${values.fat}`
    : 'غير متاحة';

export function useFoodCorrections(enabled: boolean) {
  return useGetAdminFoodCorrections({
    query: {
      queryKey: getGetAdminFoodCorrectionsQueryKey(),
      enabled,
      refetchInterval: 60_000,
      retry: false,
    },
  });
}

export function FoodCorrectionsPage() {
  const queryClient = useQueryClient();
  const list = useFoodCorrections(true);
  const approve = useApproveAdminFoodCorrection();
  const reject = useRejectAdminFoodCorrection();
  const pending = approve.isPending || reject.isPending;
  const refresh = () => void list.refetch();
  const review = (action: 'approve' | 'reject', id: string) => {
    const mutation = action === 'approve' ? approve : reject;
    mutation.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetAdminFoodCorrectionsQueryKey() }),
    });
  };

  return (
    <section className="panel feedback-panel">
      <div className="panel-heading">
        <div className="heading-icon sage"><CircleAlert size={18} /></div>
        <div><h2>تصحيحات القيم الغذائية</h2><p>راجع اقتراحات المستخدمين قبل اعتمادها.</p></div>
        <button className="icon-refresh" type="button" onClick={refresh} disabled={list.isFetching} aria-label="تحديث التصحيحات">
          <RefreshCw size={16} className={list.isFetching ? 'spin' : ''} />
        </button>
      </div>
      {list.isLoading ? (
        <div className="access-state" role="status">جارٍ تحميل التصحيحات…</div>
      ) : list.isError ? (
        <div className="access-state" role="alert">
          <strong>تعذر تحميل التصحيحات</strong>
          <p>تحقق من اتصالك ثم أعد المحاولة.</p>
          <button className="text-action" type="button" onClick={refresh}>إعادة المحاولة</button>
        </div>
      ) : !list.data?.length ? (
        <div className="empty-state"><strong>لا توجد تصحيحات بانتظار المراجعة</strong></div>
      ) : (
        <div className="feedback-list">
          {list.data.map((item) => (
            <article className="feedback-item" key={item.id} data-testid={`food-correction-${item.id}`}>
              <div className="feedback-meta">
                <strong>{item.productName}</strong>
                {item.brand ? <span>{item.brand}</span> : null}
                {item.barcode ? <span>باركود {item.barcode}</span> : null}
                {item.packageSize ? <span>{item.packageSize}</span> : null}
              </div>
              <p>القيم الحالية: {valuesLine(item.oldValues)}</p>
              <p>القيم المقترحة لكل {item.basis === '100ml' ? '100 مل' : '100 غ'}: {valuesLine(item.newValues)}</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="button button-primary" type="button" disabled={pending} onClick={() => review('approve', item.id)}>موافقة</button>
                <button className="text-action" type="button" disabled={pending} onClick={() => review('reject', item.id)}>رفض</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {(approve.isError || reject.isError) ? <p role="alert">تعذر تنفيذ الإجراء. حدّث القائمة وحاول مرة أخرى.</p> : null}
    </section>
  );
}
