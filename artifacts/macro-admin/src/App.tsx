import { useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import {
  Bell, Check, ChevronLeft, CircleAlert, Clock3, Droplets, KeyRound, LockKeyhole, MessageSquareText,
  LogOut, MessageCircle, RefreshCw, Search, Send, ShieldCheck, UserRound, UsersRound, X,
} from 'lucide-react';
import {
  getGetAdminAccessCouponQueryKey, getGetAdminAppContentQueryKey, getGetAdminOverviewQueryKey,
  getGetAdminSessionQueryKey, getGetAdminUsersQueryKey,
  getGetAdminAppFeedbackQueryKey,
  getGetAdminFoodCorrectionsQueryKey,
  useCreateAdminSession, useDeleteAdminSession, useGetAdminOverview,
  useGetAdminSession, useSendAdminBroadcast,
} from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { ContentEditor } from '@/components/content-editor';
import { UsersAccessPage } from '@/components/users-access';
import { AppFeedbackPage } from '@/components/app-feedback';
import { FoodCorrectionsPage, useFoodCorrections } from '@/components/food-corrections';
import { adminErrorMessage } from '@/lib/api-error';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();
type PresetCategory = 'water' | 'nutrition' | 'training' | 'motivation' | 'app';
const presetCategories: Array<{ id: 'all' | PresetCategory; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'water', label: 'الماء' },
  { id: 'nutrition', label: 'التغذية' },
  { id: 'training', label: 'التمارين' },
  { id: 'motivation', label: 'تحفيز' },
  { id: 'app', label: 'استخدام التطبيق' },
];
const presets = [
  { category: 'water', label: 'تذكير بشرب الماء', title: 'تذكير لطيف بالماء', message: 'خذ لحظة لنفسك واشرب كوبًا من الماء. ترطيبك اليومي يصنع فرقًا.' },
  { category: 'water', label: 'الماء قريب منك', title: 'اجعل الماء قريبًا', message: 'وجود الماء بجانبك قد يذكّرك بشربه خلال اليوم. خذ رشفة الآن إذا كان ذلك مناسبًا لك.' },
  { category: 'water', label: 'استراحة قصيرة', title: 'استراحة وماء', message: 'خذ استراحة قصيرة من انشغالك، وتحرك قليلًا واشرب الماء إذا احتجت.' },
  { category: 'motivation', label: 'خطوة صغيرة', title: 'خطوة صغيرة تصنع فرقًا', message: 'استمر، فأنت أقرب لهدفك مما تظن. كل اختيار واعٍ اليوم يستحق التقدير.' },
  { category: 'motivation', label: 'ليس كل يوم مثاليًا', title: 'ابدأ من وجبتك القادمة', message: 'إذا لم يسر يومك كما خططت، لا بأس. ارجع لعادتك في الوجبة أو الخطوة القادمة.' },
  { category: 'motivation', label: 'قدّر تقدمك', title: 'لاحظ ما أنجزته', message: 'التقدم يتكون من خطوات صغيرة متكررة. قدّر ما أنجزته اليوم، واختر خطوة بسيطة للغد.' },
  { category: 'motivation', label: 'بداية يوم', title: 'صباح مليء بالطاقة', message: 'ابدأ يومك بهدوء، واختر عادات تناسب وقتك واحتياجك اليوم.' },
  { category: 'nutrition', label: 'وجبة متوازنة', title: 'وازن مكونات وجبتك', message: 'جرّب أن تجمع في وجبتك مصدر بروتين وخضارًا ومصدرًا للطاقة، بالكميات التي تناسبك.' },
  { category: 'nutrition', label: 'تذكير بالبروتين', title: 'أضف مصدر بروتين', message: 'عند تخطيط وجبتك، اختر مصدر بروتين تحبه مثل البيض أو البقول أو الدجاج أو اللبن.' },
  { category: 'nutrition', label: 'سجّل الإضافات', title: 'لا تنسَ إضافات الوجبة', message: 'الزيت والصوص والإضافات تدخل ضمن مكونات الوجبة. سجّلها لتكون صورة يومك أوضح.' },
  { category: 'nutrition', label: 'سجّل الوجبة كما هي', title: 'تسجيل بسيط يكفي', message: 'سجّل ما أكلته بالطريقة الأقرب للواقع، وعدّل الكمية أو القيم إذا تذكرت إضافة لاحقًا.' },
  { category: 'nutrition', label: 'حضّر خيارًا مسبقًا', title: 'سهّل اختيارك القادم', message: 'تحضير وجبة أو مكون بسيط مسبقًا قد يجعل اختيارك القادم أسهل في يوم مزدحم.' },
  { category: 'training', label: 'ابدأ بتدرّج', title: 'ابدأ التمرين بهدوء', message: 'ابدأ بإحماء مناسب، ثم زد الجهد والأوزان بالتدرج الذي يناسب مستواك.' },
  { category: 'training', label: 'التقنية أولًا', title: 'ركّز على الحركة', message: 'حافظ على حركة متحكم بها ومدى مريح قبل التفكير في زيادة الوزن.' },
  { category: 'training', label: 'سجّل أوزانك', title: 'تابع تقدمك في التدريب', message: 'سجّل الوزن والتكرارات لكل مجموعة؛ ستساعدك المقارنة على ملاحظة تقدمك بمرور الوقت.' },
  { category: 'training', label: 'الراحة جزء من التدريب', title: 'امنح جسمك وقتًا للراحة', message: 'الراحة والنوم جزء من روتين التدريب. اختر جدولًا تستطيع الاستمرار عليه.' },
  { category: 'training', label: 'توقف عند الألم', title: 'استمع لجسمك', message: 'إذا شعرت بألم غير معتاد أو دوخة أثناء التمرين، أوقفه واطلب المساعدة المناسبة.' },
  { category: 'app', label: 'تذكير بتسجيل الوجبات', title: 'سجّل وجبتك عند تذكّرها', message: 'إضافة الوجبة وقت تذكّرها تساعدك على مراجعة يومك وتعديل الكمية إذا احتجت.' },
  { category: 'app', label: 'احفظ وصفة', title: 'جرّب وصفاتك المحفوظة', message: 'احفظ مكونات وصفاتك المعتادة مرة واحدة، ثم أضفها إلى يومك بسهولة عند إعدادها.' },
  { category: 'app', label: 'تابع الوزن', title: 'سجّل وزنك بانتظام', message: 'يمكنك تسجيل الوزن ومراجعة اتجاهه مع الوقت. ركّز على التغير العام بدل قراءة يوم واحد.' },
  { category: 'app', label: 'راجع أهدافك', title: 'تأكد من أهدافك اليومية', message: 'راجع أهداف السعرات والماكروز من ملفك الشخصي، وعدّلها إذا تغيّرت خطتك.' },
  { category: 'app', label: 'خطط للغد', title: 'جهّز يومك القادم', message: 'راجع وجباتك أو تمرينك القادم، واختر خطوة واحدة تجعل الالتزام أسهل.' },
];

function AppContent() {
  const queryClient = useQueryClient();
  const session = useGetAdminSession({ query: { queryKey: getGetAdminSessionQueryKey(), retry: false } });
  const login = useCreateAdminSession();
  const logout = useDeleteAdminSession();
  const overview = useGetAdminOverview({
    query: { queryKey: getGetAdminOverviewQueryKey(), enabled: session.data?.authenticated === true, retry: false },
  });
  const corrections = useFoodCorrections(session.data?.authenticated === true);
  const sendBroadcast = useSendAdminBroadcast();
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sentNotice, setSentNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [activeView, setActiveView] = useState<'notifications' | 'access' | 'feedback' | 'corrections'>('notifications');
  const [presetCategory, setPresetCategory] = useState<'all' | PresetCategory>('all');
  const [presetQuery, setPresetQuery] = useState('');
  const normalizedPresetQuery = presetQuery.trim().toLocaleLowerCase('ar');
  const visiblePresets = presets.filter((preset) => {
    const matchesCategory = presetCategory === 'all' || preset.category === presetCategory;
    const matchesSearch = !normalizedPresetQuery
      || `${preset.label} ${preset.title} ${preset.message}`.toLocaleLowerCase('ar').includes(normalizedPresetQuery);
    return matchesCategory && matchesSearch;
  });

  const submitLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError('');
    login.mutate({ data: { password } }, {
      onSuccess: (result) => {
        setPassword('');
        queryClient.setQueryData(getGetAdminSessionQueryKey(), result);
        if (result.authenticated) queryClient.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() });
        else setLoginError('تعذر تسجيل الدخول. تحقق من كلمة المرور وحاول مجددًا.');
      },
      onError: (error) => setLoginError(adminErrorMessage(error, 'تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مجددًا.')),
    });
  };

  const submitBroadcast = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError('');
    setSentNotice('');
    if (overview.data?.optedInDevices === 0) {
      setActionError('لا توجد أجهزة وافقت على الإشعارات بعد. فعّل إشعارات الإدارة من إعدادات التطبيق على هاتف مثبت عليه التطبيق.');
      return;
    }
    if (!overview.data || overview.isError) {
      setActionError('تعذر التحقق من الأجهزة المستلمة. حدّث بيانات اللوحة قبل الإرسال.');
      return;
    }
    sendBroadcast.mutate({ data: { title: title.trim(), message: message.trim() } }, {
      onSuccess: (campaign) => {
        setTitle('');
        setMessage('');
        setSentNotice(`تم قبول الإرسال إلى ${campaign.acceptedCount} جهازًا من أصل ${campaign.totalRecipients}.`);
        queryClient.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() });
      },
      onError: (error) => {
        setActionError(adminErrorMessage(error, 'تعذر تأكيد نتيجة الإرسال بسبب الاتصال. حدّث سجل الحملات قبل إعادة المحاولة لتجنب إرسال الرسالة مرتين.'));
        queryClient.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() });
      },
    });
  };

  const signOut = () => logout.mutate(undefined, {
    onSuccess: () => {
      queryClient.setQueryData(getGetAdminSessionQueryKey(), { authenticated: false });
      queryClient.removeQueries({ queryKey: getGetAdminOverviewQueryKey() });
      queryClient.removeQueries({ queryKey: getGetAdminAppContentQueryKey() });
       queryClient.removeQueries({ queryKey: getGetAdminUsersQueryKey() });
       queryClient.removeQueries({ queryKey: getGetAdminAccessCouponQueryKey() });
      queryClient.removeQueries({ queryKey: getGetAdminAppFeedbackQueryKey() });
      queryClient.removeQueries({ queryKey: getGetAdminFoodCorrectionsQueryKey() });
    },
  });

  if (session.isLoading) return <LoadingScreen />;
  if (session.isError) return (
    <CenterState icon={<CircleAlert />} title="تعذر التحقق من الجلسة" description="تحقق من اتصالك بالإنترنت ثم حاول مجددًا." action={<button className="button button-primary" onClick={() => session.refetch()}><RefreshCw size={17} /> إعادة المحاولة</button>} />
  );
  if (!session.data?.authenticated) return (
    <main className="signin-shell" dir="rtl">
      <div className="signin-aside">
        <div className="brand-lockup"><span className="brand-symbol"><Droplets size={21} /></span><span>ماكروز</span></div>
        <div className="aside-content">
          <span className="eyebrow">مساحة خاصة لفريق المجتمع</span>
          <h1>رسائل صغيرة،<br /><em>أثر يبقى.</em></h1>
          <p>مساحة هادئة لإرسال تذكيرات الماء وكلمات التشجيع إلى مجتمعك، بعناية وفي الوقت المناسب.</p>
        </div>
        <div className="aside-foot"><ShieldCheck size={17} /><span>إدارة آمنة عبر جلسة خاصة</span></div>
        <div className="decor-circle decor-one" /><div className="decor-circle decor-two" />
      </div>
      <section className="signin-main">
        <form className="signin-card" onSubmit={submitLogin}>
          <div className="mobile-brand"><span className="brand-symbol"><Droplets size={21} /></span><span>ماكروز</span></div>
          <div className="signin-icon"><LockKeyhole size={22} /></div>
          <span className="eyebrow">لوحة الإدارة</span>
          <h2>مرحبًا بعودتك</h2>
          <p className="subtle">أدخل كلمة المرور للمتابعة إلى مساحة الإدارة.</p>
          <label className="field-label" htmlFor="admin-password">كلمة المرور</label>
          <input id="admin-password" data-testid="input-admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="أدخل كلمة المرور" required maxLength={256} />
          {loginError && <div className="inline-error" role="alert"><CircleAlert size={16} />{loginError}</div>}
          <button className="button button-primary signin-submit" data-testid="button-sign-in" type="submit" disabled={login.isPending || !password.trim()}>
            {login.isPending ? <><span className="mini-spinner" /> جارٍ التحقق...</> : <>دخول آمن <ChevronLeft size={18} /></>}
          </button>
          <div className="signin-note"><LockKeyhole size={14} /><span>لا يتم حفظ كلمة المرور على هذا الجهاز</span></div>
        </form>
        <div className="signin-footer">مساحة مخصصة لفريق ماكروز <span>•</span> إدارة المجتمع بعناية</div>
      </section>
    </main>
  );

  const data = overview.data;
  const connectionState = overview.isError
    ? { label: 'تعذر اتصال قاعدة البيانات', className: 'offline' }
    : overview.data
      ? { label: 'متصل بقاعدة البيانات', className: 'online' }
      : { label: 'جارٍ التحقق من الاتصال', className: 'checking' };
  return (
    <main className="dashboard" dir="rtl">
      <aside className="sidebar">
        <div className="brand-lockup"><span className="brand-symbol"><Droplets size={21} /></span><span>ماكروز</span></div>
         <div className="sidebar-label">مساحة العمل</div>
          <button className={`nav-item ${activeView === 'notifications' ? 'active' : ''}`} onClick={() => setActiveView('notifications')}><span className="nav-icon"><Bell size={18} /></span><span>الإشعارات والمحتوى</span>{activeView === 'notifications' && <span className="nav-dot" />}</button>
          <button className={`nav-item ${activeView === 'access' ? 'active' : ''}`} onClick={() => setActiveView('access')}><span className="nav-icon"><UserRound size={18} /></span><span>المستخدمون والوصول</span>{activeView === 'access' && <span className="nav-dot" />}</button>
          <button className={`nav-item ${activeView === 'feedback' ? 'active' : ''}`} onClick={() => setActiveView('feedback')}><span className="nav-icon"><MessageSquareText size={18} /></span><span>ملاحظات التطبيق</span>{activeView === 'feedback' && <span className="nav-dot" />}</button>
          <button className={`nav-item ${activeView === 'corrections' ? 'active' : ''}`} onClick={() => setActiveView('corrections')}><span className="nav-icon"><CircleAlert size={18} /></span><span>تصحيحات القيم</span>{activeView === 'corrections' && <span className="nav-dot" />}{corrections.data?.length ? <span>{corrections.data.length}</span> : null}</button>
        <div className="sidebar-bottom">
          <div className="secure-box"><span className="secure-mark"><ShieldCheck size={17} /></span><div><strong>جلسة آمنة</strong><small>صلاحيات الإدارة مفعّلة</small></div></div>
          <button className="logout-button" onClick={signOut} disabled={logout.isPending} data-testid="button-sign-out"><LogOut size={17} /><span>{logout.isPending ? 'جارٍ الخروج...' : 'تسجيل الخروج'}</span></button>
        </div>
      </aside>
      <section className="workspace">
        <header className="topbar">
            <div><div className="crumb">ماكروز <span>/</span> <strong>{activeView === 'notifications' ? 'الإشعارات والمحتوى' : activeView === 'access' ? 'المستخدمون والوصول' : activeView === 'feedback' ? 'ملاحظات التطبيق' : 'تصحيحات القيم الغذائية'}</strong></div></div>
          <div className="topbar-meta"><span className={`live-status ${connectionState.className}`} role="status"><i /> {connectionState.label}</span><span className="topbar-divider" /><span className="admin-label">مسؤول المجتمع</span><span className="admin-avatar">م</span><button className="mobile-logout" aria-label="تسجيل الخروج" onClick={signOut}><LogOut size={18} /></button></div>
        </header>
        <div className="page-content">
          <nav className="mobile-view-switch" aria-label="أقسام لوحة الإدارة">
            <button className={activeView === 'notifications' ? 'selected' : ''} onClick={() => setActiveView('notifications')}><Bell size={15} /> الإشعارات</button>
            <button className={activeView === 'access' ? 'selected' : ''} onClick={() => setActiveView('access')}><UserRound size={15} /> الوصول</button>
            <button className={activeView === 'feedback' ? 'selected' : ''} onClick={() => setActiveView('feedback')}><MessageSquareText size={15} /> الملاحظات</button>
            <button className={activeView === 'corrections' ? 'selected' : ''} onClick={() => setActiveView('corrections')}><CircleAlert size={15} /> التصحيحات</button>
          </nav>
          {corrections.data?.length && activeView !== 'corrections' ? (
            <button className="button button-primary" type="button" onClick={() => setActiveView('corrections')}>هناك {corrections.data.length} تصحيح بانتظار المراجعة</button>
          ) : null}
          {activeView === 'corrections' ? <h1>تصحيحات القيم الغذائية</h1> : <div className="page-heading">
             <div><span className="eyebrow">{activeView === 'notifications' ? 'مركز التواصل' : activeView === 'access' ? 'إدارة الاشتراكات' : 'صوت المستخدمين'}</span><h1>{activeView === 'notifications' ? <>صباح الخير، <em>فريق ماكروز</em></> : activeView === 'access' ? <>وصول كل عضو، <em>بوضوح</em></> : <>ملاحظاتكم، <em>بوضوح</em></>}</h1><p>{activeView === 'notifications' ? 'رسائلك تصل إلى مجتمع يختار أن يسمع منك.' : activeView === 'access' ? 'تحقق من حالة الوصول، وساعد الأعضاء بمنح ترويجي موثّق.' : 'راجع رسائل المستخدمين وإصدار التطبيق ونوع الجهاز.'}</p></div>
             {activeView === 'notifications' && <button className="refresh-button" onClick={() => overview.refetch()} disabled={overview.isFetching} aria-label="تحديث البيانات"><RefreshCw size={16} className={overview.isFetching ? 'spin' : ''} /> تحديث البيانات</button>}
           </div>}

          {activeView === 'corrections' ? <FoodCorrectionsPage /> : activeView === 'access' ? <UsersAccessPage /> : activeView === 'feedback' ? <AppFeedbackPage /> : <>
          <section className="summary-row" aria-label="ملخص الأجهزة">
            <div className="summary-card main-stat">
              <div className="stat-icon"><UsersRound size={20} /></div>
              <div className="stat-copy"><span>أجهزة وافقت على استقبال الإشعارات</span><div className="stat-value" data-testid="text-opted-in-count">{overview.isLoading ? <span className="skeleton-number" /> : overview.isError ? '—' : (data?.optedInDevices ?? 0).toLocaleString('ar-SA')}</div><small>أجهزة مسجّلة بموافقة أصحابها</small></div>
              <div className="stat-watermark"><UsersRound size={82} /></div>
            </div>
            <div className="summary-aside">
              <span className="aside-overline">تواصل باحترام</span>
              <p>كل رسالة فرصة للتشجيع، لا للإزعاج.</p>
              <div className="aside-rule"><span /></div>
              <small>أرسل فقط ما يستحق انتباه مجتمعك.</small>
            </div>
          </section>

          <div className="content-grid">
            <section className="panel compose-panel">
              <div className="panel-heading"><div className="heading-icon coral"><Send size={18} /></div><div><h2>رسالة جديدة</h2><p>اكتب رسالة واضحة ومختصرة لمجتمعك</p></div><span className="panel-index">01</span></div>
              <form onSubmit={submitBroadcast} className="compose-form">
                <label htmlFor="broadcast-title">عنوان الإشعار <span>عنوان يظهر في التنبيه</span></label>
                <input id="broadcast-title" data-testid="input-broadcast-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثال: تذكير لطيف بالماء" maxLength={120} required />
                <div className="counter-row"><span>اجعل العنوان مباشرًا وواضحًا</span><span>{title.length} / ١٢٠</span></div>
                <label htmlFor="broadcast-message">نص الرسالة <span>التفاصيل التي ستصل للمستخدم</span></label>
                <textarea id="broadcast-message" data-testid="input-broadcast-message" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="اكتب رسالة تحمل قيمة وتشجّع على الاستمرار..." maxLength={1000} rows={4} required />
                <div className="counter-row"><span>رسالة ودودة، بلا مبالغة</span><span>{message.length} / ١٠٠٠</span></div>
                {actionError && <div className="inline-error" role="alert"><CircleAlert size={16} />{actionError}</div>}
                {overview.data?.optedInDevices === 0 && <div className="inline-error" role="status"><CircleAlert size={16} />لا توجد أجهزة مسجلة لاستقبال الإشعارات بعد. فتح الموقع وحده لا يفعّل إشعارات الهاتف؛ يلزم تفعيلها من التطبيق المثبت مع اكتمال إعداد Expo للإشعارات.</div>}
                {sentNotice && <div className="inline-success" role="status"><Check size={16} />{sentNotice}</div>}
                <div className="compose-bottom"><span className="audience-note"><UsersRound size={15} /> ستُرسل إلى الأجهزة الموافق عليها</span><button className="button button-primary" data-testid="button-send-broadcast" type="submit" disabled={sendBroadcast.isPending || !title.trim() || !message.trim()}>{sendBroadcast.isPending ? <><span className="mini-spinner" /> جارٍ الإرسال...</> : <>إرسال الإشعار <Send size={16} /></>}</button></div>
              </form>
            </section>

            <section className="panel preset-panel">
              <div className="panel-heading"><div className="heading-icon sage"><MessageCircle size={18} /></div><div><h2>مكتبة الرسائل والنصائح</h2><p>{presets.length} رسالة محفوظة، اخترها وعدّلها قبل الإرسال</p></div><span className="panel-index">02</span></div>
              <div className="preset-tools">
                <div className="preset-search">
                  <Search size={15} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="ابحث في الرسائل المحفوظة"
                    placeholder="ابحث بعنوان أو كلمة من النص..."
                    value={presetQuery}
                    onChange={(event) => setPresetQuery(event.target.value)}
                    data-testid="input-search-presets"
                  />
                  {presetQuery && <button type="button" aria-label="مسح البحث" onClick={() => setPresetQuery('')}><X size={14} /></button>}
                </div>
                <div className="preset-categories" role="group" aria-label="تصنيف الرسائل المحفوظة">
                  {presetCategories.map((category) => (
                    <button
                      type="button"
                      key={category.id}
                      className={`preset-category ${presetCategory === category.id ? 'active' : ''}`}
                      aria-pressed={presetCategory === category.id}
                      onClick={() => setPresetCategory(category.id)}
                      data-testid={`button-preset-filter-${category.id}`}
                    >
                      {category.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="preset-list">
                {visiblePresets.length ? visiblePresets.map((preset, index) => <button type="button" className="preset-item" key={preset.label} data-testid={`button-preset-${index}`} onClick={() => { setTitle(preset.title); setMessage(preset.message); setSentNotice(''); setActionError(''); document.getElementById('broadcast-title')?.focus(); }}>
                  <span className={`preset-marker marker-${index % 3}`}><span>{String(index + 1).padStart(2, '0')}</span></span>
                  <span className="preset-content">
                    <strong>{preset.label}</strong>
                    <small>{preset.message}</small>
                    <em>{presetCategories.find((category) => category.id === preset.category)?.label}</em>
                  </span>
                  <ChevronLeft className="preset-arrow" size={17} />
                </button>) : <div className="preset-empty">لا توجد رسائل تطابق بحثك. جرّب كلمة أخرى أو اختر تصنيفًا مختلفًا.</div>}
              </div>
              <div className="preset-foot"><span className="preset-foot-mark"><Check size={14} /></span><span>اختيار الرسالة يملأ نموذج الإرسال فقط؛ راجعها وعدّلها ثم أرسلها يدويًا.</span></div>
            </section>

            <ContentEditor />

            <section className="panel campaigns-panel">
              <div className="panel-heading campaigns-heading"><div className="heading-icon sand"><Clock3 size={18} /></div><div><h2>آخر الحملات</h2><p>ملخص عمليات الإرسال الأخيرة</p></div><span className="campaign-count">{data?.recentCampaigns?.length ?? 0} حملات</span></div>
              {overview.isLoading ? <CampaignSkeleton /> : overview.isError ? <CenterState icon={<CircleAlert />} title="تعذر تحميل الحملات" description="لم نتمكن من جلب بيانات الإرسال." action={<button className="text-action" onClick={() => overview.refetch()}>إعادة المحاولة</button>} /> : !data?.recentCampaigns?.length ? <div className="empty-state"><span className="empty-icon"><Bell size={20} /></span><strong>لا توجد حملات بعد</strong><p>ستظهر هنا تفاصيل رسائلك المرسلة.</p></div> : <div className="campaign-list">
                {data.recentCampaigns.map((campaign) => <article className="campaign-row" key={campaign.id} data-testid={`campaign-row-${campaign.id}`}>
                  <div className="campaign-mark"><MessageCircle size={17} /></div>
                  <div className="campaign-body"><div className="campaign-title-line"><h3>{campaign.title}</h3><time>{formatDate(campaign.createdAt)}</time></div><p>{campaign.message}</p><div className="campaign-stats"><span><UsersRound size={13} /> {campaign.totalRecipients.toLocaleString('ar-SA')} مستلم</span><span className="accepted"><Check size={13} /> {campaign.acceptedCount.toLocaleString('ar-SA')} قُبلت</span>{campaign.failedCount > 0 && <span className="failed"><X size={13} /> {campaign.failedCount.toLocaleString('ar-SA')} تعذّر</span>}</div></div>
                </article>)}
              </div>}
              <div className="delivery-note"><span className="note-mark"><CircleAlert size={15} /></span><p><strong>معلومة مهمة</strong> قبول الإرسال من Expo لا يعني بالضرورة أن الإشعار ظهر على كل هاتف؛ يعتمد ظهوره على إعدادات الجهاز واتصاله.</p></div>
            </section>
          </div>
          </>}
          <footer className="page-footer"><span>ماكروز <i>·</i> لوحة إدارة المجتمع</span><span>كل رسالة تبدأ بالاهتمام</span></footer>
        </div>
      </section>
    </main>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('ar-SA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(date);
}

function LoadingScreen() {
  return <main className="loading-screen" dir="rtl"><div className="loading-brand"><span className="brand-symbol"><Droplets size={21} /></span><span>ماكروز</span></div><div className="loading-lines"><i /><i /><i /></div><p>جارٍ التحقق من الجلسة</p></main>;
}

function CenterState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="center-state"><span className="center-state-icon">{icon}</span><strong>{title}</strong><p>{description}</p>{action}</div>;
}

function CampaignSkeleton() {
  return <div className="campaign-skeletons" aria-label="جارٍ تحميل الحملات">{[0, 1, 2].map((item) => <div className="campaign-skeleton" key={item}><i /><div><b /><span /><small /></div></div>)}</div>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function Router() {
  return <RoutedErrorBoundary><Switch><Route path="/" component={AppContent} /><Route component={NotFound} /></Switch></RoutedErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
