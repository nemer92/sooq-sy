
import { useEffect, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "./lib/supabase";
import {
  UserRound,
  Wallet,
  Store,
  Bell,
  Heart,
  Headset,
  BookOpen,
  Share2,
  LogOut,
  ArrowRight,
  ChevronLeft,
  LoaderCircle,
  CheckCheck,
  RefreshCw,
  X,
  Mail,
  MessageCircle,
  Sparkles,
  ShieldCheck,
  Settings,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import {
  checkForLiveUpdate,
  getLiveUpdateState,
  subscribeLiveUpdate,
} from "./lib/liveUpdate";

const itemClass =
  "group flex w-full items-center gap-3.5 rounded-2xl border border-slate-100/90 bg-white p-3.5 text-right shadow-[0_2px_10px_rgba(15,23,42,0.025)] transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md active:scale-[0.99]";

export default function Account() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [updateMessage, setUpdateMessage] = useState("");
  const [updating, setUpdating] = useState(false);
  const liveUpdate = useSyncExternalStore(
    subscribeLiveUpdate,
    getLiveUpdateState,
    getLiveUpdateState
  );
  const [showProgramInfo, setShowProgramInfo] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data } = await supabase.auth.getUser();

      if (!active) return;

      setLoggedIn(Boolean(data.user));

      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", data.user.id)
          .maybeSingle();

        if (active) {
          setDisplayName(profile?.display_name || "");
        }
      }

      if (active) setLoading(false);
    };

    void load();

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      void load();
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const shareApp = async () => {
    if (!loggedIn) {
      navigate("/auth");
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      navigate("/auth");
      return;
    }

    const { data, error } = await supabase
      .from("referral_codes")
      .select("code")
      .eq("user_id", user.id)
      .single();

    if (error || !data?.code) {
      window.alert("تعذر تحميل رابط الدعوة، حاول مرة أخرى.");
      return;
    }

    const basePath = window.location.pathname.startsWith("/sooq-sy")
      ? "/sooq-sy"
      : "";

    const link = `${window.location.origin}${basePath}/auth?ref=${encodeURIComponent(data.code)}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "انضم إلى Sooq.Sy",
          text: "شارك تطبيق سوق سوريا مع أصدقائك واربح النقاط!",
          url: link,
        });
      } else {
        await navigator.clipboard.writeText(link);
        window.alert("تم نسخ رابط الدعوة.");
      }
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "AbortError") {
        window.alert("تعذرت مشاركة الرابط.");
      }
    }
  };

  const signOut = async () => {
    const confirmed = await window.sooqConfirm(
      "هل أنت متأكد أنك تريد تسجيل الخروج؟"
    );

    if (!confirmed) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      window.alert("تعذر تسجيل الخروج، حاول مرة أخرى.");
      return;
    }

    navigate("/");
  };

  const runUpdate = async () => {
    setUpdating(true);
    setUpdateMessage("جارٍ فحص التحديثات...");

    try {
      await checkForLiveUpdate();
      setUpdateMessage(
        getLiveUpdateState().message || "تم فحص التحديثات."
      );
    } catch {
      setUpdateMessage("تعذر فحص التحديثات حالياً.");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-brand-bg"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50">
            <LoaderCircle
              className="animate-spin text-emerald-700"
              size={28}
            />
          </div>
          <p className="text-xs font-semibold text-slate-400">
            جارٍ تحميل حسابك...
          </p>
        </div>
      </main>
    );
  }

  const options = [
    {
      label: "الملف الشخصي",
      note: "تعديل بياناتك ومعلومات حسابك",
      icon: UserRound,
      color: "bg-emerald-50 text-emerald-700",
      action: () => navigate("/profile"),
    },
    {
      label: "الإعدادات",
      note: "الإشعارات وكلمة المرور وأمان الحساب",
      icon: Settings,
      color: "bg-slate-100 text-slate-700",
      action: () => (loggedIn ? navigate("/settings") : navigate("/auth")),
    },
    {
      label: "المحفظة",
      note: "رصيدك وحركات المحفظة",
      icon: Wallet,
      color: "bg-amber-50 text-amber-700",
      action: () => navigate("/wallet"),
    },
    {
      label: "إدارة متاجري",
      note: "عرض متاجرك وإدارة إعلاناتها واشتراكاتها",
      icon: Store,
      color: "bg-teal-50 text-teal-700",
      action: () => navigate("/my-stores"),
    },
    {
      label: "مفضلتي",
      note: "الإعلانات التي حفظتها",
      icon: Heart,
      color: "bg-rose-50 text-rose-700",
      action: () => navigate("/favorites"),
    },
    {
      label: "خدمة العملاء",
      note: "نحن هنا لمساعدتك والإجابة عن استفساراتك",
      icon: Headset,
      color: "bg-sky-50 text-sky-700",
      action: () => (loggedIn ? navigate("/support") : navigate("/auth")),
    },
    {
      label: "التعرّف على البرنامج",
      note: "اكتشف خدمات المنصة وطريقة استخدامها",
      icon: BookOpen,
      color: "bg-violet-50 text-violet-700",
      action: () => setShowProgramInfo(true),
    },
  ];

  return (
    <>
      <main
        dir="rtl"
        className="min-h-screen bg-brand-bg px-3 pb-28 pt-5 sm:px-5 sm:pt-7"
      >
        <div className="mx-auto max-w-xl md:max-w-3xl">
          {/* رأس الصفحة */}
<header className="relative mb-4 overflow-hidden rounded-[24px] bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-600 p-4 text-white shadow-lg shadow-emerald-900/10 sm:p-5">
  <div className="pointer-events-none absolute -left-12 -top-16 h-40 w-40 rounded-full border-[22px] border-white/[0.06]" />
  <div className="pointer-events-none absolute -bottom-16 right-20 h-40 w-40 rounded-full bg-white/[0.05] blur-2xl" />

  <div className="relative">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/10">
          <UserRound size={17} />
        </span>
        <span className="text-xs font-bold tracking-wide text-emerald-50">
          Sooq.Sy
        </span>
      </div>

      <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-50">
        حسابك الشخصي
      </span>
    </div>

    <div className="mt-4">
      <h1 className="text-xl font-black tracking-tight sm:text-2xl">
        حسابي
      </h1>

      <p className="mt-1.5 max-w-sm text-xs leading-6 text-emerald-50/90">
        {loggedIn
          ? `أهلاً ${displayName || "بك"}، من هون فيك تدير حسابك وتتابع خدماتك بسهولة.`
          : "سجّل الدخول للوصول إلى خدمات حسابك والاستفادة من مزايا سوق سوريا."}
      </p>
    </div>

    {!loggedIn && (
      <button
        type="button"
        onClick={() => navigate("/auth")}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-emerald-800 shadow-sm transition hover:bg-emerald-50 active:scale-[0.98]"
      >
        تسجيل الدخول
        <ChevronLeft size={16} />
      </button>
    )}

    {loggedIn && (
      <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-50">
        <ShieldCheck size={14} />
        حسابك جاهز لإدارة خدماتك
      </div>
    )}
  </div>
</header>

          {/* عنوان الخدمات */}
          <div className="mb-3 flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-black text-slate-800">
                خدمات الحساب
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                كل ما تحتاجه لإدارة حسابك من مكان واحد
              </p>
            </div>

            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
              <Sparkles size={16} />
            </span>
          </div>

          {/* قائمة الخدمات */}
          <div className="space-y-2.5 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
            {options.map(({ label, note, icon: Icon, color, action }) => (
              <button
                key={label}
                type="button"
                onClick={action}
                className={label === "مفضلتي" ? `${itemClass} md:hidden` : itemClass}
              >
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${color}`}
                >
                  <Icon size={21} strokeWidth={2} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-slate-800">
                    {label}
                  </span>
                  <span className="mt-1 block text-[11px] leading-5 text-slate-500">
                    {note}
                  </span>
                </span>

                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-400 transition group-hover:bg-emerald-50 group-hover:text-emerald-700">
                  <ChevronLeft size={17} />
                </span>
              </button>
            ))}
          </div>

          {/* المشاركة وتسجيل الخروج */}
          {loggedIn && (
            <section className="mt-6">
              <div className="mb-3 px-1">
                <h2 className="text-sm font-black text-slate-800">
                  خيارات إضافية
                </h2>
                <p className="mt-1 text-[11px] text-slate-400">
                  شارك المنصة أو أدر جلسة حسابك
                </p>
              </div>

              <button
                type="button"
                onClick={() => void shareApp()}
                className={itemClass}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <Share2 size={21} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-slate-800">
                    شارك التطبيق واربح نقاط
                  </span>
                  <span className="mt-1 block text-[11px] text-slate-500">
                    ادعُ أصدقاءك واكسب المكافآت
                  </span>
                </span>

                <ChevronLeft size={18} className="shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => void signOut()}
                className={`${itemClass} mt-2.5 hover:border-rose-200 hover:bg-rose-50/30`}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                  <LogOut size={20} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-rose-700">
                    تسجيل الخروج
                  </span>
                  <span className="mt-1 block text-[11px] text-slate-500">
                    تسجيل الخروج من حسابك الحالي
                  </span>
                </span>

                <ChevronLeft size={18} className="shrink-0 text-rose-300" />
              </button>
            </section>
          )}

          {/* تحديث التطبيق */}
          {Capacitor.isNativePlatform() && (
            <section className="mt-5 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
              <div className="flex items-center gap-3 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <RefreshCw size={20} />
                </span>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-slate-800">
                    تحديث التطبيق
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-500">
                    تأكد من استخدام أحدث إصدار متاح
                  </p>
                </div>

                <button
                  type="button"
                  disabled={updating}
                  onClick={() => void runUpdate()}
                  className="flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  <RefreshCw
                    size={14}
                    className={updating ? "animate-spin" : ""}
                  />
                  فحص
                </button>
              </div>

              {(() => {
                const busy =
                  liveUpdate.status === "checking" ||
                  liveUpdate.status === "downloading" ||
                  liveUpdate.status === "applying";
                const showBar =
                  updating &&
                  (busy || liveUpdate.status === "upToDate");
                const message = updating
                  ? liveUpdate.message || updateMessage
                  : updateMessage;

                if (!message && !showBar) return null;

                const indeterminate = liveUpdate.status === "checking";
                const percent = Math.min(
                  100,
                  Math.max(0, Math.round(liveUpdate.progress))
                );
                const isError = !updating && liveUpdate.status === "error";

                return (
                  <div className="border-t border-brand-border bg-brand-light/50 px-4 py-3">
                    {message && (
                      <p
                        className={`text-xs leading-6 ${
                          isError ? "text-red-700" : "text-brand-dark"
                        }`}
                      >
                        {message}
                      </p>
                    )}

                    {showBar && (
                      <div className="mt-2">
                        <div
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={indeterminate ? undefined : percent}
                          className="relative h-2.5 w-full overflow-hidden rounded-full bg-white shadow-inner ring-1 ring-brand-border"
                        >
                          {indeterminate ? (
                            <div className="absolute inset-y-0 w-1/3 animate-[updateBarSlide_1.2s_ease-in-out_infinite] rounded-full bg-brand" />
                          ) : (
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-brand-gold to-brand transition-[width] duration-300 ease-out"
                              style={{ width: `${percent}%` }}
                            />
                          )}
                        </div>

                        {!indeterminate && (
                          <div className="mt-1 flex items-center justify-between text-[11px] font-bold text-brand-dark">
                            <span>
                              {liveUpdate.status === "applying"
                                ? "جارٍ التطبيق..."
                                : "جارٍ التحميل..."}
                            </span>
                            <span dir="ltr">{percent}%</span>
                          </div>
                        )}
                      </div>
                    )}

                    <style>{`
                      @keyframes updateBarSlide {
                        0% { right: -35%; }
                        100% { right: 102%; }
                      }
                    `}</style>
                  </div>
                );
              })()}
            </section>
          )}

          {/* العودة إلى السوق */}
          <button
            type="button"
            onClick={() => navigate("/")}
            className="mx-auto mt-7 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-emerald-700"
          >
            <ArrowRight size={15} />
            العودة إلى السوق
          </button>

          <p className="pb-3 pt-1 text-center text-[10px] font-medium text-slate-300">
            Sooq.Sy · سوق سوريا
          </p>
        </div>
      </main>

      <ProgramInfoModal
        open={showProgramInfo}
        onClose={() => setShowProgramInfo(false)}
      />
    </>
  );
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
      {open && (
        <div
          className="fixed inset-0 z-[99990] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm"
          onClick={onClose}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-2xl"
          >
            {/* رأس النافذة */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-l from-emerald-50 via-white to-white px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <BookOpen size={19} />
                  </span>
                  <h2 className="text-lg font-black text-slate-900">
                    معلومات Sooq.SY
                  </h2>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  دليلك لاستخدام المنصة والتعرف على خدماتها
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600"
              >
                <X size={20} />
              </button>
            </div>

            {/* التبويبات */}
            <div className="flex gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
              <button
                type="button"
                onClick={() => setHelpTab("guide")}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition ${
                  helpTab === "guide"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                <BookOpen size={17} />
                معلومات البرنامج
              </button>

              <button
                type="button"
                onClick={() => setHelpTab("developer")}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition ${
                  helpTab === "developer"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                <UserRound size={17} />
                عن المبرمج
              </button>
            </div>

            {/* محتوى النافذة */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-[#fbfcfb] p-4 sm:p-6">
              {helpTab === "guide" ? (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-emerald-100 bg-gradient-to-l from-emerald-50 to-white p-5">
                    <div className="mb-2 flex items-center gap-2">
                      <Sparkles size={18} className="text-emerald-700" />
                      <h3 className="font-black text-emerald-800">
                        أهلاً بك في Sooq.SY
                      </h3>
                    </div>
                    <p className="text-sm leading-7 text-slate-700">
                      Sooq.SY منصة للإعلانات المبوبة تساعدك على عرض المنتجات
                      والخدمات والعثور على ما تبحث عنه بسهولة.
                    </p>
                  </div>

                  {[
                    {
                      title: "البحث عن الإعلانات",
                      description:
                        "تصفح أحدث الإعلانات، وابحث باستخدام الكلمات المفتاحية، وحدد التصنيف والمحافظة والمدينة وحالة المنتج للوصول إلى النتائج المناسبة.",
                    },
                    {
                      title: "إضافة إعلان جديد",
                      description:
                        "من زر أضف إعلانك يمكنك إدخال عنوان الإعلان ووصفه وصوره وسعره وتحديد التصنيف والموقع وحالة المنتج، ثم إرسال الإعلان للمراجعة.",
                    },
                    {
                      title: "الإعلانات المميزة ⭐",
                      description:
                        "الإعلان المميز يحصل على تمييز بصري يساعد على إبراز الإعلان. تتوفر خيارات التمييز وفق الرصيد والاشتراك المتاح.",
                    },
                    {
                      title: "المتاجر",
                      description:
                        "يمكنك إنشاء متجر وعرض إعلاناتك من خلاله وإدارة إعلانات المتجر ومتابعة حالة المتجر واشتراكه.",
                    },
                    {
                      title: "إدارة إعلاناتك",
                      description:
                        "من قسم إعلاناتي يمكنك متابعة إعلاناتك وتعديلها وإدارة حالتها، وتمييز الإعلانات المؤهلة أو أرشفتها.",
                    },
                    {
                      title: "المفضلة",
                      description:
                        "أضف الإعلانات التي تهمك إلى المفضلة حتى تتمكن من الرجوع إليها بسهولة لاحقاً.",
                    },
                    {
                      title: "الرسائل والمراسلات",
                      description:
                        "تواصل مع أصحاب الإعلانات من خلال الرسائل، وتابع محادثاتك والتنبيهات الخاصة بالرسائل الجديدة.",
                    },
                    {
                      title: "التبرعات",
                      description:
                        "يمكنك تصفح إعلانات التبرعات أو إضافة إعلان تبرع من خلال الخيارات المتاحة في المنصة.",
                    },
                    {
                      title: "إيقاف المتجر وإعلاناته",
                      description:
                        "يمكن لمالك المتجر إيقاف متجره وفق الخيارات المتاحة، مع إمكانية تحديد ظهور إعلانات المتجر أو إخفائها بحسب وضع الإيقاف.",
                    },
                    {
                      title: "الأمان والاستخدام",
                      description:
                        "تأكد من صحة معلومات الإعلان، وتواصل بحذر، ولا تشارك كلمات المرور أو بياناتك السرية مع أي شخص.",
                    },
                  ].map((section, index) => (
                    <div
                      key={index}
                      className="rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.025)]"
                    >
                      <h3 className="text-sm font-black text-slate-800">
                        {section.title}
                      </h3>
                      <p className="mt-2 text-sm leading-7 text-slate-600">
                        {section.description}
                      </p>
                    </div>
                  ))}

                  <div className="rounded-2xl border border-slate-100 bg-white p-5 text-center">
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                      <Heart size={19} />
                    </div>
                    <p className="text-sm font-bold text-slate-700">
                      شكراً لاستخدامك Sooq.SY
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      نتمنى لك تجربة سهلة ومميزة.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-6 text-center">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 text-3xl font-black text-white shadow-lg shadow-emerald-200/70">
                      أ
                    </div>

                    <h3 className="mt-4 text-xl font-black text-slate-900">
                      أحمد وليد النمر
                    </h3>

                    <p className="mt-2 text-sm font-bold text-emerald-700">
                      مبرمج ومطور Sooq.SY
                    </p>

                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      أعمل على تطوير وتحسين منصة Sooq.SY لتوفير تجربة استخدام
                      سهلة ومنظمة، ومساعدة المستخدمين على التواصل ونشر
                      الإعلانات وإدارة متاجرهم.
                    </p>
                  </div>

                  {/* البريد الإلكتروني */}
                  <a
                    href="mailto:ahvip92@gmail.com"
                    className="group flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 transition hover:border-emerald-200 hover:bg-emerald-50/50"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Mail size={21} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-slate-400">
                        البريد الإلكتروني
                      </p>
                      <p className="mt-1 break-all text-sm font-bold text-slate-800">
                        ahvip92@gmail.com
                      </p>
                    </div>

                    <ChevronLeft
                      size={18}
                      className="text-slate-300 transition group-hover:text-emerald-700"
                    />
                  </a>

                  {/* واتساب */}
                  <a
                    href="https://wa.me/963936534195"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 transition hover:border-green-200 hover:bg-green-50/50"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700">
                      <MessageCircle size={21} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-slate-400">
                        الهاتف والواتساب
                      </p>
                      <p
                        dir="ltr"
                        className="mt-1 text-right text-sm font-bold text-slate-800"
                      >
                        0936534195
                      </p>
                    </div>

                    <span className="rounded-lg bg-green-50 px-2.5 py-1.5 text-[10px] font-bold text-green-700">
                      تواصل
                    </span>
                  </a>

                  {/* Facebook */}
                  <a
                    href="https://www.facebook.com/viip4"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="group flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 transition hover:border-blue-200 hover:bg-blue-50/50"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <svg
                        viewBox="0 0 24 24"
                        width="21"
                        height="21"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M13.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v1.8H7V13h2.8v8h3.7z" />
                      </svg>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-slate-400">
                        Facebook
                      </p>
                      <p className="mt-1 break-all text-sm font-bold text-slate-800">
                        www.facebook.com/viip4
                      </p>
                    </div>

                    <span className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold text-blue-700">
                      زيارة الحساب
                    </span>
                  </a>

                  <p className="rounded-2xl border border-slate-100 bg-white p-4 text-center text-xs leading-6 text-slate-500">
                    شكراً لثقتكم بـ Sooq.SY، ونسعد دائماً باقتراحاتكم
                    وملاحظاتكم لتطوير المنصة.
                  </p>
                </div>
              )}
            </div>

            {/* أسفل النافذة */}
            <div className="border-t border-slate-100 bg-white p-4">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700 active:scale-[0.99]"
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
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (active) {
          setError("يرجى تسجيل الدخول لمشاهدة الإشعارات.");
          setLoading(false);
        }
        return;
      }

      const { data, error: queryError } = await supabase
        .from("user_notifications")
        .select("id, read_at, created_at, notifications(title, body, link)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (queryError) {
        setError("تعذر تحميل الإشعارات حالياً.");
      } else {
        setItems(data || []);
      }

      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, []);

  const markRead = async (item: any) => {
    if (!item.read_at) {
      const readAt = new Date().toISOString();

      const { error: updateError } = await supabase
        .from("user_notifications")
        .update({ read_at: readAt })
        .eq("id", item.id);

      if (!updateError) {
        setItems((current) =>
          current.map((x) =>
            x.id === item.id ? { ...x, read_at: readAt } : x
          )
        );
      }
    }

    const notification = Array.isArray(item.notifications)
      ? item.notifications[0]
      : item.notifications;

    if (notification?.link) {
      navigate(notification.link);
    }
  };

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-brand-bg px-3 pb-28 pt-5 sm:px-5"
    >
      <div className="mx-auto max-w-xl md:max-w-3xl">
        <button
          type="button"
          onClick={() => navigate("/account")}
          className="mb-5 flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-emerald-700"
        >
          <ArrowRight size={15} />
          العودة إلى حسابي
        </button>

        <div className="mb-5 rounded-3xl bg-gradient-to-l from-emerald-900 to-teal-600 p-5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <Bell size={23} />
            </span>
            <div>
              <h1 className="text-xl font-black">الإشعارات</h1>
              <p className="mt-1 text-xs text-emerald-50">
                تابع آخر التنبيهات والتحديثات الخاصة بك
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-100 bg-white py-16 text-center">
            <LoaderCircle className="mx-auto animate-spin text-emerald-700" />
            <p className="mt-3 text-xs text-slate-400">
              جارٍ تحميل الإشعارات...
            </p>
          </div>
        ) : error ? (
          <p className="rounded-2xl border border-slate-100 bg-white p-5 text-sm leading-7 text-slate-600">
            {error}
          </p>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white px-5 py-12 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
              <Bell size={25} />
            </span>
            <p className="mt-4 text-sm font-bold text-slate-700">
              ما عندك إشعارات حالياً
            </p>
            <p className="mt-1 text-xs text-slate-400">
              رح تظهر هون أي تنبيهات جديدة بتوصلك.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const n = Array.isArray(item.notifications)
                ? item.notifications[0]
                : item.notifications;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void markRead(item)}
                  className={`w-full rounded-2xl border p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                    item.read_at
                      ? "border-slate-100 bg-white"
                      : "border-emerald-200 bg-emerald-50/60"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        item.read_at
                          ? "bg-slate-50 text-slate-400"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      <Bell size={18} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <strong className="block text-sm font-extrabold text-slate-800">
                        {n?.title || "إشعار جديد"}
                      </strong>

                      <span className="mt-1 block whitespace-pre-wrap text-xs leading-6 text-slate-600">
                        {n?.body || ""}
                      </span>

                      <span className="mt-2 block text-[10px] text-slate-400">
                        {new Date(item.created_at).toLocaleString("ar-SY")}
                      </span>
                    </span>

                    {!item.read_at && (
                      <CheckCheck
                        size={17}
                        className="mt-1 shrink-0 text-emerald-700"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

export function AppGuidePage() {
  const navigate = useNavigate();

  const sections = [
    [
      "البحث عن الإعلانات",
      "تصفح أحدث الإعلانات وابحث بالكلمات المفتاحية، وحدد التصنيف والمحافظة والمدينة للوصول إلى النتائج المناسبة.",
    ],
    [
      "إضافة إعلان جديد",
      "من زر انشر إعلانك أدخل عنوان الإعلان ووصفه وصوره وسعره، وحدد التصنيف والموقع وحالة المنتج ثم أرسل الإعلان للمراجعة.",
    ],
    [
      "إدارة إعلاناتك",
      "من قسم إعلاناتي تابع إعلاناتك وعدّلها وأدر حالتها، وميّز الإعلانات المؤهلة أو أرشفها.",
    ],
    [
      "المتاجر",
      "يمكنك إنشاء متجر وعرض إعلاناتك من خلاله وإدارة إعلانات المتجر ومتابعة حالة الاشتراك.",
    ],
    [
      "المفضلة",
      "أضف الإعلانات التي تهمك إلى المفضلة حتى ترجع إليها بسهولة لاحقاً.",
    ],
    [
      "الرسائل والإشعارات",
      "تواصل مع أصحاب الإعلانات من خلال الرسائل، وتابع التنبيهات المتعلقة بحسابك وإعلاناتك.",
    ],
  ];

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-brand-bg px-3 pb-28 pt-5 sm:px-5"
    >
      <div className="mx-auto max-w-xl md:max-w-3xl">
        <button
          type="button"
          onClick={() => navigate("/account")}
          className="mb-5 flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-emerald-700"
        >
          <ArrowRight size={15} />
          العودة إلى حسابي
        </button>

        <header className="mb-5 rounded-3xl bg-gradient-to-l from-emerald-900 to-teal-600 p-5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <BookOpen size={23} />
            </span>
            <div>
              <h1 className="text-xl font-black">
                التعرّف على البرنامج
              </h1>
              <p className="mt-1 text-xs text-emerald-50">
                دليل سريع لاستخدام سوق سوريا
              </p>
            </div>
          </div>
        </header>

        <div className="space-y-3">
          {sections.map(([title, body]) => (
            <section
              key={title}
              className="rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.025)]"
            >
              <h2 className="text-sm font-extrabold text-emerald-800">
                {title}
              </h2>
              <p className="mt-2 text-xs leading-7 text-slate-600">
                {body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
