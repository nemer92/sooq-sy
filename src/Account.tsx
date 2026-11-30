import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "./lib/supabase";
import {
  UserRound, Wallet, Store, Bell, Heart, Headset, BookOpen, Share2,
  LogOut, ArrowRight, ChevronLeft, LoaderCircle, CheckCheck, RefreshCw,
  X, Mail, MessageCircle,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { checkForLiveUpdate, getLiveUpdateState } from "./lib/liveUpdate";

const itemClass = "flex w-full items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 text-right shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50/50 active:scale-[0.99]";

export default function Account() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [updateMessage, setUpdateMessage] = useState("");
  const [updating, setUpdating] = useState(false);
  const [showProgramInfo, setShowProgramInfo] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      setLoggedIn(Boolean(data.user));
      if (data.user) {
        const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", data.user.id).maybeSingle();
        if (active) setDisplayName(profile?.display_name || "");
      }
      if (active) setLoading(false);
    };
    void load();
    const { data: listener } = supabase.auth.onAuthStateChange(() => { void load(); });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  const shareApp = async () => {
    if (!loggedIn) { navigate("/auth"); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate("/auth"); return; }
    const { data, error } = await supabase.from("referral_codes").select("code").eq("user_id", user.id).single();
    if (error || !data?.code) { window.alert("تعذر تحميل رابط الدعوة، حاول مرة أخرى."); return; }
    const basePath = window.location.pathname.startsWith("/sooq-sy") ? "/sooq-sy" : "";
    const link = `${window.location.origin}${basePath}/auth?ref=${encodeURIComponent(data.code)}`;
    try {
      if (navigator.share) await navigator.share({ title: "انضم إلى Sooq.Sy", text: "شارك تطبيق سوق سوريا مع أصدقائك واربح النقاط!", url: link });
      else { await navigator.clipboard.writeText(link); window.alert("تم نسخ رابط الدعوة."); }
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "AbortError") window.alert("تعذرت مشاركة الرابط.");
    }
  };

  const signOut = async () => {
    const confirmed = await window.sooqConfirm("هل أنت متأكد أنك تريد تسجيل الخروج؟");
    if (!confirmed) return;
    const { error } = await supabase.auth.signOut();
    if (error) { window.alert("تعذر تسجيل الخروج، حاول مرة أخرى."); return; }
    navigate("/");
  };

  const runUpdate = async () => {
    setUpdating(true); setUpdateMessage("جارٍ فحص التحديثات...");
    try { await checkForLiveUpdate(); setUpdateMessage(getLiveUpdateState().message || "تم فحص التحديثات."); }
    catch { setUpdateMessage("تعذر فحص التحديثات حالياً."); }
    finally { setUpdating(false); }
  };

  if (loading) return <main dir="rtl" className="flex min-h-screen items-center justify-center bg-slate-50"><LoaderCircle className="animate-spin text-emerald-700" size={30} /></main>;

  const options = [
    { label: "الملف الشخصي", note: "تعديل بياناتك ومعلومات حسابك", icon: UserRound, color: "text-emerald-700 bg-emerald-50", action: () => navigate("/profile") },
    { label: "المحفظة", note: "رصيدك وحركات المحفظة", icon: Wallet, color: "text-amber-700 bg-amber-50", action: () => navigate("/wallet") },
    { label: "إنشاء متجر", note: "أنشئ متجرك وابدأ بعرض منتجاتك", icon: Store, color: "text-teal-700 bg-teal-50", action: () => navigate("/store-subscription") },
    { label: "مفضلتي", note: "الإعلانات التي حفظتها", icon: Heart, color: "text-rose-700 bg-rose-50", action: () => navigate("/favorites") },
    { label: "خدمة العملاء", note: "تواصل مع فريق الدعم", icon: Headset, color: "text-sky-700 bg-sky-50", action: () => loggedIn ? navigate("/support") : navigate("/auth") },
    { label: "التعرّف على البرنامج", note: "معلومات البرنامج وعن المبرمج", icon: BookOpen, color: "text-violet-700 bg-violet-50", action: () => setShowProgramInfo(true) },
  ];

  return <>
  <main dir="rtl" className="min-h-screen bg-[#f5f7f6] px-3 pb-28 pt-5 sm:px-5">
    <div className="mx-auto max-w-xl">
      <header className="mb-4 rounded-3xl bg-gradient-to-l from-emerald-900 via-emerald-700 to-teal-500 p-5 text-white shadow-sm">
        <p className="text-xs font-semibold text-emerald-100">Sooq.Sy</p>
        <h1 className="mt-1 text-2xl font-black">حسابي</h1>
        <p className="mt-2 text-sm text-emerald-50">{loggedIn ? `أهلاً ${displayName || "بك"}، من هون فيك تدير حسابك ونشاطك.` : "سجّل الدخول للوصول إلى خدمات حسابك."}</p>
        {!loggedIn && <button onClick={() => navigate("/auth")} className="mt-4 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-emerald-800">تسجيل الدخول</button>}
      </header>
      <div className="space-y-2">
        {options.map(({ label, note, icon: Icon, color, action }) => <button key={label} type="button" onClick={action} className={itemClass}>
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon size={21}/></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-extrabold text-slate-800">{label}</span><span className="mt-1 block text-[11px] text-slate-500">{note}</span></span>
          <ChevronLeft size={18} className="text-slate-400"/>
        </button>)}
      </div>
      {loggedIn && <>
        <button type="button" onClick={() => void shareApp()} className={`${itemClass} mt-3`}>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Share2 size={21}/></span>
          <span className="flex-1"><span className="block text-sm font-extrabold text-slate-800">شارك التطبيق واربح نقاط</span><span className="mt-1 block text-[11px] text-slate-500">ادعُ أصدقاءك واكسب المكافآت</span></span><ChevronLeft size={18} className="text-slate-400"/>
        </button>
        <button type="button" onClick={() => void signOut()} className={`${itemClass} mt-2 text-rose-600`}>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50"><LogOut size={20}/></span><span className="flex-1 text-sm font-extrabold">تسجيل الخروج</span><ChevronLeft size={18}/>
        </button>
      </>}
      {Capacitor.isNativePlatform() && <section className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4">
        <button type="button" disabled={updating} onClick={() => void runUpdate()} className="flex w-full items-center gap-3 text-right text-sm font-bold text-blue-900 disabled:opacity-60"><RefreshCw size={19} className={updating ? "animate-spin" : ""}/> فحص تحديث التطبيق</button>
        {updateMessage && <p className="mt-2 text-xs text-blue-700">{updateMessage}</p>}
      </section>}
      <button onClick={() => navigate("/")} className="mt-5 flex items-center gap-2 text-xs font-bold text-slate-500"><ArrowRight size={15}/> العودة إلى السوق</button>
    </div>
  </main>
  <ProgramInfoModal open={showProgramInfo} onClose={() => setShowProgramInfo(false)} />
  </>;
}


type ProgramInfoModalProps = {
  open: boolean;
  onClose: () => void;
};

function ProgramInfoModal({ open, onClose }: ProgramInfoModalProps) {
  const [helpTab, setHelpTab] = useState<"guide" | "developer">("guide");

useEffect(() => {
  if (open) {
    setHelpTab("guide");
  }
}, [open]);

  return (
    <>
{/* نافذة معلومات البرنامج والمبرمج */}
{open && (
  <div
    className="fixed inset-0 z-[99990] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm"
    onClick={() => onClose()}
  >
    <div
      dir="rtl"
      onClick={(e) => e.stopPropagation()}
      className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl"
    >
      {/* رأس النافذة */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-l from-emerald-50 to-white px-5 py-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">
            معلومات  Sooq.SY
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            دليلك لاستخدام المنصة والتعرف على خدماتها
          </p>
        </div>

        <button
          type="button"
          onClick={() => onClose()}
          aria-label="إغلاق"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm transition hover:bg-red-50 hover:text-red-600"
        >
          <X size={20} />
        </button>
      </div>

      {/* التبويبات */}
      <div className="flex gap-2 border-b border-slate-100 px-4 py-3">
        <button
          type="button"
          onClick={() => setHelpTab("guide")}
          className={`flex-1 rounded-xl px-3 py-3 text-sm font-bold transition ${
            helpTab === "guide"
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <span className="ml-1">؟</span>
          معلومات البرنامج
        </button>

        <button
          type="button"
          onClick={() => setHelpTab("developer")}
          className={`flex-1 rounded-xl px-3 py-3 text-sm font-bold transition ${
            helpTab === "developer"
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <span className="ml-1">♙</span>
          عن المبرمج
        </button>
      </div>

      {/* محتوى النافذة */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">

        {helpTab === "guide" ? (
          <div className="space-y-4">

            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
              <h3 className="font-black text-emerald-800">
                أهلاً بك في Sooq.SY
              </h3>
              <p className="mt-2 text-sm leading-7 text-slate-700">
                Sooq.SY منصة للإعلانات المبوبة تساعدك على عرض المنتجات
                والخدمات والعثور على ما تبحث عنه بسهولة.
              </p>
            </div>

            {[
              {
                title: "البحث عن الإعلانات",
                description:
                  "تصفح أحدث الإعلانات، وابحث باستخدام الكلمات المفتاحية، وحدد التصنيف والمحافظة والمدينة وحالة المنتج للوصول إلى النتائج المناسبة."
              },
              {
                title: "إضافة إعلان جديد",
                description:
                  "من زر أضف إعلانك يمكنك إدخال عنوان الإعلان ووصفه وصوره وسعره وتحديد التصنيف والموقع وحالة المنتج، ثم إرسال الإعلان للمراجعة."
              },
              {
                title: "الإعلانات المميزة ⭐",
                description:
                  "الإعلان المميز يحصل على تمييز بصري يساعد على إبراز الإعلان. تتوفر خيارات التمييز وفق الرصيد والاشتراك المتاح."
              },
              {
                title: "المتاجر",
                description:
                  "يمكنك إنشاء متجر وعرض إعلاناتك من خلاله وإدارة إعلانات المتجر ومتابعة حالة المتجر واشتراكه."
              },
              {
                title: "إدارة إعلاناتك",
                description:
                  "من قسم إعلاناتي يمكنك متابعة إعلاناتك وتعديلها وإدارة حالتها، وتمييز الإعلانات المؤهلة أو أرشفتها."
              },
              {
                title: "المفضلة",
                description:
                  "أضف الإعلانات التي تهمك إلى المفضلة حتى تتمكن من الرجوع إليها بسهولة لاحقاً."
              },
              {
                title: "الرسائل والمراسلات",
                description:
                  "تواصل مع أصحاب الإعلانات من خلال الرسائل، وتابع محادثاتك والتنبيهات الخاصة بالرسائل الجديدة."
              },

              {
                title: "التبرعات",
                description:
                  "يمكنك تصفح إعلانات التبرعات أو إضافة إعلان تبرع من خلال خيار تبرع الآن."
              },
              {
                title: "إيقاف المتجر وإعلاناته",
                description:
                  "يمكن لمالك المتجر إيقاف متجره وفق الخيارات المتاحة، مع إمكانية تحديد ظهور إعلانات المتجر أو إخفائها بحسب وضع الإيقاف."
              },
              {
                title: "الأمان والاستخدام",
                description:
                  "تأكد من صحة معلومات الإعلان، وتواصل بحذر، ولا تشارك كلمات المرور أو بياناتك السرية مع أي شخص."
              }
            ].map((section, index) => (
              <div
                key={index}
                className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
              >
                <h3 className="font-black text-slate-800">
                  {section.title}
                </h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  {section.description}
                </p>
              </div>
            ))}

            <div className="rounded-2xl bg-slate-50 p-4 text-center">
              <p className="text-sm font-bold text-slate-700">
                شكراً لاستخدامك Sooq SY ❤️
              </p>
              <p className="mt-1 text-xs text-slate-500">
                نتمنى لك تجربة سهلة ومميزة.
              </p>
            </div>

          </div>
        ) : (
          <div className="space-y-5">

            <div className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-6 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-600 text-3xl font-black text-white shadow-lg shadow-emerald-200">
                أ
              </div>

              <h3 className="mt-4 text-xl font-black text-slate-900">
                أحمد وليد النمر
              </h3>

              <p className="mt-2 text-sm font-medium text-emerald-700">
                مبرمج ومطور Sooq.Sy
              </p>

              <p className="mt-3 text-sm leading-7 text-slate-600">
                أعمل على تطوير وتحسين منصة Sooq.Sy لتوفير تجربة استخدام
                سهلة ومنظمة، ومساعدة المستخدمين على التواصل ونشر الإعلانات
                وإدارة متاجرهم.
              </p>
            </div>

            {/* البريد الإلكتروني */}
            <a
              href="mailto:ahvip92@gmail.com"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 transition hover:border-emerald-200 hover:bg-emerald-50"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Mail size={21} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-400">
                  البريد الإلكتروني
                </p>
                <p className="mt-1 break-all text-sm font-bold text-slate-800">
                  ahvip92@gmail.com
                </p>
              </div>
            </a>

            {/* واتساب */}
            <a
              href="https://wa.me/963936534195"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 transition hover:border-green-200 hover:bg-green-50"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-100 text-green-700">
                <MessageCircle size={21} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-400">
                  الهاتف والواتساب
                </p>
                <p dir="ltr" className="mt-1 text-right text-sm font-bold text-slate-800">
                  0936534195
                </p>
              </div>

              <span className="text-xs font-bold text-green-700">
                تواصل
              </span>
            </a>

            <a
              href="https://www.facebook.com/viip4"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 transition hover:border-blue-200 hover:bg-blue-50"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true">
                  <path d="M13.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v1.8H7V13h2.8v8h3.7z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-400">
                  Facebook
                </p>
                <p className="mt-1 break-all text-sm font-bold text-slate-800">
                  www.facebook.com/viip4
                </p>
              </div>
              <span className="text-xs font-bold text-blue-700">
                زيارة الحساب
              </span>
            </a>
            <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs leading-6 text-slate-500">
              شكراً لثقتكم ب Sooq.SY، ونسعد دائماً باقتراحاتكم وملاحظاتكم
              لتطوير المنصة.
            </p>

          </div>
        )}
      </div>

      {/* أسفل النافذة */}
      <div className="border-t border-slate-100 bg-white px-4 py-3">
        <button
          type="button"
          onClick={() => onClose()}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 active:scale-[0.99]"
        >
          إغلاق
        </button>
      </div>
    </div>
  </div>
)}
    </>
  );
}


export function NotificationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (active) { setError("يرجى تسجيل الدخول لمشاهدة الإشعارات."); setLoading(false); } return; }
      const { data, error: queryError } = await supabase.from("user_notifications").select("id, read_at, created_at, notifications(title, body, link)").eq("user_id", user.id).order("created_at", { ascending: false });
      if (!active) return;
      if (queryError) setError("تعذر تحميل الإشعارات حالياً."); else setItems(data || []);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);
  const markRead = async (item: any) => {
    if (!item.read_at) {
      const readAt = new Date().toISOString();
      const { error: updateError } = await supabase.from("user_notifications").update({ read_at: readAt }).eq("id", item.id);
      if (!updateError) setItems((current) => current.map((x) => x.id === item.id ? { ...x, read_at: readAt } : x));
    }
    const notification = Array.isArray(item.notifications) ? item.notifications[0] : item.notifications;
    if (notification?.link) navigate(notification.link);
  };
  return <main dir="rtl" className="min-h-screen bg-slate-50 px-3 pb-28 pt-5"><div className="mx-auto max-w-xl">
    <button onClick={() => navigate("/account")} className="mb-4 flex items-center gap-2 text-xs font-bold text-slate-500"><ArrowRight size={15}/> العودة إلى حسابي</button>
    <h1 className="mb-4 text-xl font-black text-slate-900">الإشعارات</h1>
    {loading ? <div className="py-16 text-center"><LoaderCircle className="mx-auto animate-spin text-emerald-700"/></div> : error ? <p className="rounded-xl bg-white p-4 text-sm text-slate-600">{error}</p> : items.length === 0 ? <p className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">ما عندك إشعارات حالياً.</p> : <div className="space-y-2">{items.map((item) => { const n = Array.isArray(item.notifications) ? item.notifications[0] : item.notifications; return <button key={item.id} onClick={() => void markRead(item)} className={`w-full rounded-2xl border p-4 text-right shadow-sm ${item.read_at ? "border-slate-100 bg-white" : "border-emerald-200 bg-emerald-50/70"}`}><div className="flex items-start gap-2"><Bell size={18} className="mt-0.5 shrink-0 text-emerald-700"/><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">{n?.title || "إشعار جديد"}</strong><span className="mt-1 block whitespace-pre-wrap text-xs leading-6 text-slate-600">{n?.body || ""}</span><span className="mt-2 block text-[10px] text-slate-400">{new Date(item.created_at).toLocaleString("ar-SY")}</span></span>{!item.read_at && <CheckCheck size={16} className="text-emerald-700"/>}</div></button>; })}</div>}
  </div></main>;
}

export function AppGuidePage() {
  const navigate = useNavigate();
  const sections = [
    ["البحث عن الإعلانات", "تصفح أحدث الإعلانات وابحث بالكلمات المفتاحية، وحدد التصنيف والمحافظة والمدينة للوصول إلى النتائج المناسبة."],
    ["إضافة إعلان جديد", "من زر انشر إعلانك أدخل عنوان الإعلان ووصفه وصوره وسعره، وحدد التصنيف والموقع وحالة المنتج ثم أرسل الإعلان للمراجعة."],
    ["إدارة إعلاناتك", "من قسم إعلاناتي تابع إعلاناتك وعدّلها وأدر حالتها، وميّز الإعلانات المؤهلة أو أرشفها."],
    ["المتاجر", "يمكنك إنشاء متجر وعرض إعلاناتك من خلاله وإدارة إعلانات المتجر ومتابعة حالة الاشتراك."],
    ["المفضلة", "أضف الإعلانات التي تهمك إلى المفضلة حتى ترجع إليها بسهولة لاحقاً."],
    ["الرسائل والإشعارات", "تواصل مع أصحاب الإعلانات من خلال الرسائل، وتابع التنبيهات المتعلقة بحسابك وإعلاناتك."],
  ];
  return <main dir="rtl" className="min-h-screen bg-slate-50 px-3 pb-28 pt-5"><div className="mx-auto max-w-xl"><button onClick={() => navigate("/account")} className="mb-4 flex items-center gap-2 text-xs font-bold text-slate-500"><ArrowRight size={15}/> العودة إلى حسابي</button><h1 className="text-xl font-black text-slate-900">التعرّف على البرنامج</h1><p className="mb-4 mt-2 text-sm text-slate-500">دليل سريع لاستخدام سوق سوريا</p><div className="space-y-3">{sections.map(([title, body]) => <section key={title} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><h2 className="text-sm font-extrabold text-emerald-800">{title}</h2><p className="mt-2 text-xs leading-7 text-slate-600">{body}</p></section>)}</div></div></main>;
}
