
import {
  StrictMode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { supabase } from "./lib/supabase";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";

import Auth from "./Auth.tsx";
import "./index.css";
import "./dark.css";
import "./i18n.css";
import "./desktop.css";
import "./admin-desktop.css";
import "./chat.css";
import DesktopNav from "./components/DesktopNav";
import { LanguageProvider } from "./lib/language";
import { initTheme } from "./lib/theme";

initTheme();
import App from "./App.tsx";
import Home from "./Home.tsx";
import AdDetails from "./AdDetails.tsx";
import AddAd from "./AddAd.tsx";
import MyAds from "./MyAds.tsx";
import EditAd from "./EditAd.tsx";
import Messages from "./Messages.tsx";
import Favorites from "./Favorites.tsx";
import Profile from "./Profile";
import Settings from "./Settings";
import WalletPage from "./Wallet.tsx";
import AdminConversation from "./AdminConversation";
import PushNotificationsSetup from "./PushNotificationsSetup";
import LiveUpdateReady from "./LiveUpdateReady";
import FeaturedCampaign from "./FeaturedCampaign.tsx";
import Subscriptions from "./Subscriptions.tsx";
import PublicAds from "./PublicAds.tsx";
import PublicDonations from "./PublicDonations.tsx";
import Stores from "./Stores";
import StoreDetails from "./StoreDetails";
import MyStores from "./MyStores";
import ManageStore from "./ManageStore";
import StoreSubscription from "./StoreSubscription.tsx";
import PublicProfile from "./PublicProfile";
import MySales from "./MySales";
import DeliveryDriver from "./DeliveryDriver";
import DeviceKeyTest from "./DeviceKeyTest";
import Support from "./Support.tsx";
import Account, { NotificationsPage, AppGuidePage } from "./Account";
import { Home as HomeIcon, MessageCircle, Plus, Megaphone, UserRound } from "lucide-react";
import { processPendingAdUploads } from "./lib/adUploadQueue";



// ==========================================
// أنواع نوافذ Sooq.sy المخصصة
// ==========================================

declare global {
  interface Window {
    sooqConfirm: (message: string) => Promise<boolean>;
    sooqPrompt: (message: string) => Promise<string | null>;
  }
}

type DialogRequest =
  | {
      id: number;
      type: "alert";
      message: string;
    }
  | {
      id: number;
      type: "confirm";
      message: string;
      resolve: (value: boolean) => void;
    }
  | {
      id: number;
      type: "prompt";
      message: string;
      resolve: (value: string | null) => void;
    };

let enqueueCustomDialog:
  | ((dialog: DialogRequest) => void)
  | null = null;

const pendingDialogs: DialogRequest[] = [];
let nextDialogId = 0;

function queueCustomDialog(dialog: DialogRequest) {
  if (enqueueCustomDialog) {
    enqueueCustomDialog(dialog);
  } else {
    pendingDialogs.push(dialog);
  }
}

// استبدال alert الافتراضي
window.alert = (message?: any): void => {
  queueCustomDialog({
    id: ++nextDialogId,
    type: "alert",
    message: String(message ?? ""),
  });
};

// نافذة تأكيد مخصصة
window.sooqConfirm = (message: string): Promise<boolean> => {
  return new Promise((resolve) => {
    queueCustomDialog({
      id: ++nextDialogId,
      type: "confirm",
      message: String(message ?? ""),
      resolve,
    });
  });
};

// نافذة إدخال نص مخصصة
window.sooqPrompt = (message: string): Promise<string | null> => {
  return new Promise((resolve) => {
    queueCustomDialog({
      id: ++nextDialogId,
      type: "prompt",
      message: String(message ?? ""),
      resolve,
    });
  });
};

// ==========================================
// عرض نوافذ التنبيه والتأكيد والإدخال
// ==========================================

function CustomAlertHost() {
  const [dialogs, setDialogs] = useState<DialogRequest[]>([]);
  const [promptValue, setPromptValue] = useState("");

  useEffect(() => {
    enqueueCustomDialog = (dialog: DialogRequest) => {
      setDialogs((previous) => [...previous, dialog]);
    };

    if (pendingDialogs.length > 0) {
      const previousDialogs = pendingDialogs.splice(0);

      setDialogs((previous) => [
        ...previous,
        ...previousDialogs,
      ]);
    }

    return () => {
      enqueueCustomDialog = null;
    };
  }, []);

  const currentDialog = dialogs[0];

  useEffect(() => {
    setPromptValue("");
  }, [currentDialog?.id]);

  const finishDialog = (
    result: boolean | string | null = null
  ) => {
    if (!currentDialog) return;

    if (currentDialog.type === "confirm") {
      currentDialog.resolve(result === true);
    }

    if (currentDialog.type === "prompt") {
      currentDialog.resolve(
        typeof result === "string" ? result : null
      );
    }

    setDialogs((previous) => previous.slice(1));
  };

  if (!currentDialog) {
    return null;
  }

  const isAlert = currentDialog.type === "alert";
  const isConfirm = currentDialog.type === "confirm";
  const isPrompt = currentDialog.type === "prompt";

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/50 px-5 py-6 backdrop-blur-sm"
      dir="rtl"
      role="presentation"
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-2xl"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sooq-dialog-title"
        aria-describedby="sooq-dialog-message"
      >
        <div className="flex flex-col items-center px-6 pb-5 pt-7 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="34"
              height="34"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-emerald-600"
              aria-hidden="true"
            >
              <path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
          </div>

          <h2
            id="sooq-dialog-title"
            className="text-xl font-black text-emerald-700"
          >
            Sooq.sy
          </h2>

          <div className="mt-2 h-1 w-12 rounded-full bg-emerald-500" />

          <p
            id="sooq-dialog-message"
            className="mt-5 w-full whitespace-pre-wrap break-words text-[15px] font-medium leading-8 text-slate-700"
          >
            {currentDialog.message}
          </p>

          {isPrompt && (
            <input
              key={currentDialog.id}
              type="text"
              value={promptValue}
              onChange={(event) =>
                setPromptValue(event.target.value)
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  finishDialog(promptValue);
                }
              }}
              autoFocus
              className="mt-5 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-right text-base text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              placeholder="اكتب هنا..."
            />
          )}
        </div>

        <div className="flex gap-3 px-6 pb-6">
          {isAlert && (
            <button
              type="button"
              onClick={() => finishDialog()}
              autoFocus
              className="w-full rounded-2xl bg-emerald-600 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-600/20 transition-colors hover:bg-emerald-700 active:scale-[0.98]"
            >
              حسناً
            </button>
          )}

          {isConfirm && (
            <>
              <button
                type="button"
                onClick={() => finishDialog(false)}
                autoFocus
                className="w-1/2 rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3.5 text-base font-bold text-slate-700 transition-colors hover:bg-slate-200 active:scale-[0.98]"
              >
                إلغاء
              </button>

              <button
                type="button"
                onClick={() => finishDialog(true)}
                className="w-1/2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-600/20 transition-colors hover:bg-emerald-700 active:scale-[0.98]"
              >
                تأكيد
              </button>
            </>
          )}

          {isPrompt && (
            <>
              <button
                type="button"
                onClick={() => finishDialog(null)}
                className="w-1/2 rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3.5 text-base font-bold text-slate-700 transition-colors hover:bg-slate-200 active:scale-[0.98]"
              >
                إلغاء
              </button>

              <button
                type="button"
                onClick={() => finishDialog(promptValue)}
                className="w-1/2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-600/20 transition-colors hover:bg-emerald-700 active:scale-[0.98]"
              >
                متابعة
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AppUrlListener() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    let listener: { remove: () => Promise<void> } | undefined;

    const openUrl = (url: string) => {
      try {
        const parsed = new URL(url);

        if (parsed.host !== "sooq-sy.pages.dev") return;

        navigate(
          `${parsed.pathname}${parsed.search}${parsed.hash}`,
          { replace: true }
        );
      } catch (error) {
        console.error("Invalid app link:", error);
      }
    };

    const setup = async () => {
      listener = await CapacitorApp.addListener(
        "appUrlOpen",
        ({ url }) => openUrl(url)
      );

      if (!active) {
        await listener.remove();
        return;
      }

      const launch = await CapacitorApp.getLaunchUrl();

      if (active && launch?.url) {
        openUrl(launch.url);
      }
    };

    void setup();

    return () => {
      active = false;
      void listener?.remove();
    };
  }, [navigate]);

  return null;
}

// ==========================================
// حفظ واستعادة موضع التمرير على أندرويد فقط
// ==========================================

function MobileScrollRestoration() {
  const location = useLocation();
  const navigationType = useNavigationType();

  const positionsRef = useRef<Map<string, number>>(new Map());
  const currentKeyRef = useRef(location.key);

  const isAndroid =
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === "android";

  useEffect(() => {
    if (!isAndroid) return;

    const saveScrollPosition = () => {
      positionsRef.current.set(
        currentKeyRef.current,
        window.scrollY
      );
    };

    window.addEventListener("scroll", saveScrollPosition, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", saveScrollPosition);
    };
  }, [isAndroid]);

  useLayoutEffect(() => {
    if (!isAndroid) return;

    currentKeyRef.current = location.key;

    if (navigationType !== "POP") {
      positionsRef.current.set(location.key, 0);
      return;
    }

    const savedPosition = positionsRef.current.get(location.key);

    if (savedPosition === undefined) return;

    let frameId = 0;
    let attempts = 0;
    let cancelled = false;

    const restorePosition = () => {
      if (cancelled) return;

      const maximumScroll =
        document.documentElement.scrollHeight - window.innerHeight;

      if (
        maximumScroll >= savedPosition ||
        attempts >= 120
      ) {
        window.scrollTo({
          top: Math.min(savedPosition, Math.max(0, maximumScroll)),
          left: 0,
          behavior: "instant",
        });

        return;
      }

      attempts += 1;
      frameId = requestAnimationFrame(restorePosition);
    };

    frameId = requestAnimationFrame(restorePosition);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
    };
  }, [location.key, navigationType, isAndroid]);

  return null;
}

// ==========================================
// ط¸â€¦ط·آ¹ط·آ§ط¸â€‍ط·آ¬ط·آ© ط·آ²ط·آ± ط·آ§ط¸â€‍ط·آ±ط·آ¬ط¸ث†ط·آ¹ ط¸ظ¾ط¸ظ¹ ط·ع¾ط·آ·ط·آ¨ط¸ظ¹ط¸â€ڑ ط·آ£ط¸â€ ط·آ¯ط·آ±ط¸ث†ط¸ظ¹ط·آ¯ ط¸ظ¾ط¸â€ڑط·آ·
// ==========================================

function MobileBackButtonHandler() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (
      !Capacitor.isNativePlatform() ||
      Capacitor.getPlatform() !== "android"
    ) {
      return;
    }

    let active = true;
    let removeListener: (() => void) | undefined;

    const setupBackButton = async () => {
      const listener = await CapacitorApp.addListener(
        "backButton",
        () => {
          const historyState = window.history.state as
            | { idx?: number }
            | null;

          const historyIndex =
            typeof historyState?.idx === "number"
              ? historyState.idx
              : 0;

          if (historyIndex > 0) {
            window.history.back();
            return;
          }

          if (location.pathname !== "/") {
            navigate("/", { replace: true });
            return;
          }

          void CapacitorApp.exitApp();
        }
      );

      if (!active) {
        await listener.remove();
        return;
      }

      removeListener = () => {
        void listener.remove();
      };
    };

    void setupBackButton().catch((error) => {
      console.error("Back button setup error:", error);
    });

    return () => {
      active = false;
      removeListener?.();
    };
  }, [location.pathname, navigate]);

  return null;
}

// ==========================================
// التحقق من وضع الصيانة
// ==========================================

function MaintenanceGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const location = useLocation();
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [loading, setLoading] = useState(true);
  // على الكمبيوتر نتخطى فيديو البداية
  const skipIntro =
    !Capacitor.isNativePlatform() &&
    window.matchMedia?.("(min-width: 1024px) and (pointer: fine)").matches === true;
  const [introFinished, setIntroFinished] = useState(skipIntro);
  const [introStarted, setIntroStarted] = useState(false);

  useEffect(() => {
    const loadMaintenanceMode = async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("maintenance_mode")
        .eq("id", 1)
        .single();

      if (!error) {
        setMaintenanceMode(data.maintenance_mode ?? false);
      }

      setLoading(false);
    };

    loadMaintenanceMode();
  }, []);

  if (location.pathname.startsWith("/admin")) {
    return <>{children}</>;
  }

  if (skipIntro && loading) {
    return (
      <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-brand-bg">
        <img
          src="/app-icon.png?v=1"
          alt="Sooq.Sy"
          className="h-16 w-16 animate-pulse rounded-2xl object-contain"
        />
      </div>
    );
  }

  if (!introFinished || loading) {
    return (
      <div className="fixed inset-0 z-[99999] flex min-h-screen items-center justify-center overflow-hidden bg-white">
        <video
          src="/intro/intro.MP4"
          autoPlay
          muted
          playsInline
          controls={false}
          disablePictureInPicture
          preload="auto"
          onPlaying={() => setIntroStarted(true)}
          onEnded={() => setIntroFinished(true)}
          onError={() => setIntroFinished(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-150 ${introStarted ? "opacity-100" : "opacity-0"}`}
        />
      </div>
    );
  }
  if (maintenanceMode) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-slate-50 px-4"
      >
        <div className="w-full max-w-lg rounded-3xl border bg-white p-10 text-center shadow-sm">
          <div className="mb-5 text-5xl">🛠️</div>

          <h1 className="text-2xl font-black text-slate-800">
            الموقع قيد الصيانة
          </h1>

          <p className="mt-4 leading-8 text-slate-500">
            نعمل حالياً على إجراء بعض التحسينات والتحديثات.
            نعتذر عن توقف الخدمة مؤقتاً، وسنعود إليكم قريباً.
          </p>

          <p className="mt-6 text-sm font-bold text-emerald-600">
            شكراً لتفهمكم ❤️
          </p>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}

function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    const sync = async () => { const { data } = await supabase.auth.getSession(); setLoggedIn(Boolean(data.session)); };
    void sync();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setLoggedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  const path = location.pathname;
  const visible = path === "/" || path === "/messages" || /^\/messages\/[^/]+$/.test(path) || path === "/add-ad" || path === "/my-ads" || path === "/account" || path === "/profile" || path === "/notifications" || path === "/app-guide";
  if (!visible) return null;
  const active = (target: string) => target === "/" ? path === "/" : path === target || (target === "/messages" && path.startsWith("/messages"));
  const nav = (target: string) => navigate(target);
  return (
  <nav dir="rtl" className="fixed inset-x-0 bottom-0 z-[90] border-t border-slate-100/90 bg-white/95 px-2 pt-0 pb-[calc(env(safe-area-inset-bottom)+0.15rem)] shadow-[0_-5px_18px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden">

    <style>{`
      .sooq-nav-indicator {
        position: absolute;
        top: 2px;
        bottom: 2px;
        width: 20%;
        border-radius: 17px;
        background: linear-gradient(145deg, rgba(15,91,74,.10), rgba(15,91,74,.04));
        border: 1px solid rgba(15,91,74,.08);
        border-bottom: 3px solid #FFD60A;
        transition: inset-inline-start .55s cubic-bezier(.22,1,.36,1);
        pointer-events: none;
      }

      .sooq-nav-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 28px;
        border-radius: 15px;
        transition: background .28s ease, color .28s ease;
      }

      .sooq-nav-icon.is-home { animation: sooqHome .72s cubic-bezier(.2,.8,.2,1) both; }
      .sooq-nav-icon.is-chat { animation: sooqChat .72s ease both; }
      .sooq-nav-icon.is-ads { animation: sooqAds .72s ease both; }
      .sooq-nav-icon.is-user { animation: sooqUser .72s ease both; }
      .sooq-nav-plus {
        transition: transform .3s cubic-bezier(.2,.8,.2,1);
      }

      button[aria-label="Add advertisement"]:active .sooq-nav-plus {
        transform: rotate(45deg) scale(1.07);
      }

      @keyframes sooqHome {
        0% { transform: translateY(0) scale(1); }
        35% { transform: translateY(-3px) scale(1.06) rotate(-3deg); }
        65% { transform: translateY(1px) scale(.98) rotate(1deg); }
        100% { transform: translateY(0) scale(1); }
      }

      @keyframes sooqChat {
        0% { transform: scale(1) rotate(0); }
        30% { transform: scale(1.07) rotate(-3deg); }
        55% { transform: scale(.98) rotate(2deg); }
        100% { transform: scale(1) rotate(0); }
      }

      @keyframes sooqAds {
        0% { transform: rotate(0) translateY(0); }
        30% { transform: rotate(-6deg) translateY(-2px); }
        60% { transform: rotate(3deg) translateY(0); }
        100% { transform: rotate(0) translateY(0); }
      }

      @keyframes sooqUser {
        0% { transform: translateY(0) scale(1); }
        35% { transform: translateY(-3px) scale(1.06); }
        65% { transform: translateY(0) scale(.98); }
        100% { transform: translateY(0) scale(1); }
      }

      @keyframes sooqPlus {
        0% { transform: scale(1) rotate(0); }
        45% { transform: scale(1.07) rotate(90deg); }
        75% { transform: scale(.98) rotate(180deg); }
        100% { transform: scale(1) rotate(180deg); }
      }

      @media (prefers-reduced-motion: reduce) {
        .sooq-nav-icon, .sooq-nav-plus, .sooq-nav-indicator {
          animation: none !important;
          transition: none !important;
        }
      }
    `}</style>

    <div className="relative mx-auto grid max-w-xl grid-cols-5 items-end">

      <span className="sooq-nav-indicator" style={{
        insetInlineStart: active("/") ? "0%" :
          active("/messages") ? "20%" :
          active("/add-ad") ? "40%" :
          active("/my-ads") ? "60%" : "80%"
      }} />

      {/* الرئيسية */}
      <button type="button" onClick={() => nav("/")} aria-label="Home"
        className={`relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 py-0 transition-all duration-200 active:scale-[0.97] ${active("/") ? "text-emerald-700" : "text-slate-500 hover:text-emerald-600"}`}>
        <span className={`sooq-nav-icon ${active("/") ? "is-home" : ""}`}>
          <HomeIcon size={19} strokeWidth={active("/") ? 2.7 : 2} />
        </span>
        <span className={`text-[10px] transition-all duration-300 ${active("/") ? "font-black" : "font-semibold"}`}>&#x627;&#x644;&#x631;&#x626;&#x64A;&#x633;&#x64A;&#x629;</span>
      </button>

      {/* المحادثات */}
      <button type="button" onClick={() => nav(loggedIn ? "/messages" : "/auth")} aria-label="Messages"
        className={`relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 py-0 transition-all duration-200 active:scale-[0.97] ${active("/messages") ? "text-emerald-700" : "text-slate-500 hover:text-emerald-600"}`}>
        <span className={`sooq-nav-icon ${active("/messages") ? "is-chat" : ""}`}>
          <MessageCircle size={19} strokeWidth={active("/messages") ? 2.7 : 2} />
        </span>
        <span className={`text-[10px] transition-all duration-300 ${active("/messages") ? "font-black" : "font-semibold"}`}>&#x627;&#x644;&#x645;&#x62D;&#x627;&#x62F;&#x62B;&#x627;&#x62A;</span>
      </button>

      {/* نشر إعلان */}
      <button type="button" onClick={() => nav("/add-ad")} aria-label="Add advertisement"
        className="relative z-10 -mt-6 flex min-w-0 flex-col items-center justify-center gap-1 text-emerald-700 transition-all duration-200 active:scale-[0.97]">
        <span className={`sooq-nav-plus flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white bg-brand-gold text-brand-dark shadow-[0_4px_13px_rgba(15,91,74,0.30)] ${active("/add-ad") ? "ring-2 ring-brand-light" : ""}`}>
          <Plus size={24} strokeWidth={2.4} />
        </span>
        <span className={`text-[10px] transition-all duration-300 ${active("/add-ad") ? "font-black" : "font-bold"}`}>&#x627;&#x646;&#x634;&#x631; &#x625;&#x639;&#x644;&#x627;&#x646;&#x643;</span>
      </button>

      {/* إعلاناتي */}
      <button type="button" onClick={() => nav(loggedIn ? "/my-ads" : "/auth")} aria-label="My advertisements"
        className={`relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 py-0 transition-all duration-200 active:scale-[0.97] ${active("/my-ads") ? "text-emerald-700" : "text-slate-500 hover:text-emerald-600"}`}>
        <span className={`sooq-nav-icon ${active("/my-ads") ? "is-ads" : ""}`}>
          <Megaphone size={19} strokeWidth={active("/my-ads") ? 2.7 : 2} />
        </span>
        <span className={`text-[10px] transition-all duration-300 ${active("/my-ads") ? "font-black" : "font-semibold"}`}>&#x625;&#x639;&#x644;&#x627;&#x646;&#x627;&#x62A;&#x64A;</span>
      </button>

      {/* حسابي */}
      <button type="button" onClick={() => nav("/account")} aria-label="My account"
        className={`relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 py-0 transition-all duration-200 active:scale-[0.97] ${active("/account") || active("/profile") ? "text-emerald-700" : "text-slate-500 hover:text-emerald-600"}`}>
        <span className={`sooq-nav-icon ${active("/account") || active("/profile") ? "is-user" : ""}`}>
          <UserRound size={19} strokeWidth={active("/account") || active("/profile") ? 2.7 : 2} />
        </span>
        <span className={`text-[10px] transition-all duration-300 ${active("/account") || active("/profile") ? "font-black" : "font-semibold"}`}>&#x62D;&#x633;&#x627;&#x628;&#x64A;</span>
      </button>

    </div>
  </nav>
);
}

// انتقال ناعم بين الصفحات (يُعاد بناؤه عند تغيّر القسم الرئيسي فقط)
function PageTransition({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const section = location.pathname.split("/")[1] || "home";

  return (
    <div key={section} className="sooq-page-enter">
      {children}
    </div>
  );
}

// ==========================================
function AdUploadQueueRunner() {
  useEffect(() => {
    const processQueue = () => {
      void processPendingAdUploads();
    };

    processQueue();
    window.addEventListener("online", processQueue);

    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      processQueue();
    });

    return () => {
      window.removeEventListener("online", processQueue);
      authListener.subscription.unsubscribe();
    };
  }, []);

  return null;
}
// ط·ع¾ط·آ´ط·ط›ط¸ظ¹ط¸â€‍ ط·آ§ط¸â€‍ط·ع¾ط·آ·ط·آ¨ط¸ظ¹ط¸â€ڑ
// ==========================================

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LanguageProvider>
    <BrowserRouter
      basename="/"
    >
      <AdUploadQueueRunner />
      <AppUrlListener />
      <MobileScrollRestoration />
      <MobileBackButtonHandler />

      <LiveUpdateReady />
      <PushNotificationsSetup />

      <MaintenanceGuard>
        <DesktopNav />
        <PageTransition>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ad/:id" element={<AdDetails />} />
          <Route path="/admin" element={<App />} />

          <Route
            path="/admin/conversation/:id"
            element={<AdminConversation />}
          />

          <Route path="/auth" element={<Auth />} />
          <Route path="/device-key-test" element={<DeviceKeyTest />} />
          <Route path="/add-ad" element={<AddAd />} />
          <Route path="/edit-ad/:id" element={<EditAd />} />

          <Route path="/messages" element={<Messages />} />
          <Route path="/messages/:id" element={<Messages />} />

          <Route path="/my-ads" element={<MyAds />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/account" element={<Account />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/app-guide" element={<AppGuidePage />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route path="/featured-ads" element={<PublicAds />} />
          <Route path="/regular-ads" element={<PublicAds />} />
          <Route path="/donations" element={<PublicDonations />} />
          <Route path="/stores" element={<Stores />} />
          <Route path="/store/:id" element={<StoreDetails />} />
          <Route path="/my-stores" element={<MyStores />} />
          <Route path="/manage-store/:id" element={<ManageStore />} />
          <Route path="/user/:id" element={<PublicProfile />} />
          <Route path="/my-sales" element={<MySales />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="/support" element={<Support />} />
          <Route path="/delivery-driver" element={<DeliveryDriver />} />
          <Route path="/store-subscription/:id" element={<StoreSubscription />} />
<Route path="/store-subscription" element={<StoreSubscription />} />
<Route
            path="/featured-campaign/:adId"
            element={<FeaturedCampaign />}
          />
        </Routes>
        </PageTransition>
        <MobileBottomNav />
      </MaintenanceGuard>

      <CustomAlertHost />
    </BrowserRouter>
    </LanguageProvider>
  </StrictMode>
);
