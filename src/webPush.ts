import { Capacitor } from "@capacitor/core";
import { supabase } from "./lib/supabase";

// إعدادات Firebase للويب (مفاتيح عامة وليست أسراراً)
const FIREBASE_WEB_CONFIG = {
  apiKey: "AIzaSyAhtKYB9yevHM7ec8HEdSvvLMIVdldDXwo",
  authDomain: "sooq-sy-ca531.firebaseapp.com",
  projectId: "sooq-sy-ca531",
  storageBucket: "sooq-sy-ca531.firebasestorage.app",
  messagingSenderId: "171150571192",
  appId: "1:171150571192:web:44cfeb8331f28d002be64d",
};

// المفتاح العام (Web Push certificate / VAPID) من Firebase Console > Cloud Messaging
export const WEB_PUSH_VAPID_KEY: string =
  (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined) ??
  "BLLFn6u52eGvp6rJ3QZSRvfC-qiVEUnfCkw1j15l_g9QX9iEYqjgsZbAJNr8UW8AcYMUa1OF7wQc7SoyS_chja8";

const SW_URL = `${import.meta.env.BASE_URL}firebase-messaging-sw.js`;

export type WebPushStatus =
  | "unsupported"
  | "needs-install"
  | "not-configured"
  | "default"
  | "denied"
  | "granted";

function isIos() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function getWebPushStatus(): WebPushStatus {
  if (typeof window === "undefined" || Capacitor.isNativePlatform()) {
    return "unsupported";
  }

  // حتى يُضبط مفتاح VAPID لا نعرض أي شيء
  if (!WEB_PUSH_VAPID_KEY) return "not-configured";

  // الآيفون يدعم الإشعارات فقط للموقع المضاف إلى الشاشة الرئيسية
  if (isIos() && !isStandalone()) return "needs-install";

  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }

  return Notification.permission as WebPushStatus;
}

let foregroundHandlerAttached = false;

async function getMessagingToken(): Promise<string> {
  const [{ initializeApp, getApps, getApp }, messagingModule] =
    await Promise.all([import("firebase/app"), import("firebase/messaging")]);

  const { getMessaging, getToken, onMessage, isSupported } = messagingModule;

  if (!(await isSupported())) {
    throw new Error("هذا المتصفح لا يدعم إشعارات الويب.");
  }

  const app = getApps().length ? getApp() : initializeApp(FIREBASE_WEB_CONFIG);

  const registration = await navigator.serviceWorker.register(SW_URL, {
    scope: import.meta.env.BASE_URL,
  });

  await navigator.serviceWorker.ready;

  const messaging = getMessaging(app);

  const token = await getToken(messaging, {
    vapidKey: WEB_PUSH_VAPID_KEY,
    serviceWorkerRegistration: registration,
  });

  if (!token) throw new Error("تعذر الحصول على رمز الإشعارات.");

  // عند فتح التطبيق: نعرض الإشعار أيضاً (iOS يتطلب إظهار إشعار لكل push)
  if (!foregroundHandlerAttached) {
    foregroundHandlerAttached = true;

    onMessage(messaging, (payload) => {
      const data = payload.data ?? {};

      void registration.showNotification(data.title || "Sooq.Sy", {
        body: data.body || "",
        icon: "/logo.png",
        badge: "/favicon.png",
        dir: "rtl",
        lang: "ar",
        tag: data.user_notification_id || data.message_id || data.type,
        data: {
          link: data.link || "",
          type: data.type || "",
          conversation_id: data.conversation_id || "",
        },
      });
    });
  }

  return token;
}

async function saveToken(token: string) {
  const { error } = await supabase.rpc("register_push_token", {
    p_token: token,
    p_platform: "web",
  });

  if (error) throw error;
}

export async function enableWebPush(): Promise<{ ok: boolean; message: string }> {
  const status = getWebPushStatus();

  if (status === "needs-install") {
    return {
      ok: false,
      message:
        "على الآيفون: افتح الموقع في Safari، اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، ثم افتح التطبيق من الأيقونة وفعّل الإشعارات.",
    };
  }

  if (status === "unsupported") {
    return { ok: false, message: "هذا الجهاز أو المتصفح لا يدعم إشعارات الويب." };
  }

  if (status === "not-configured") {
    return { ok: false, message: "إشعارات الويب غير مفعّلة من الإدارة بعد." };
  }

  if (status === "denied") {
    return {
      ok: false,
      message: "تم رفض الإذن سابقاً. فعّل الإشعارات من إعدادات الجهاز أو المتصفح لهذا الموقع.",
    };
  }

  try {
    const { data } = await supabase.auth.getSession();

    if (!data.session) {
      return { ok: false, message: "سجّل الدخول أولاً لتفعيل الإشعارات." };
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      return {
        ok: false,
        message:
          permission === "denied"
            ? "تم رفض الإذن. فعّل الإشعارات من إعدادات الجهاز لهذا الموقع."
            : "لم يتم منح إذن الإشعارات.",
      };
    }

    await saveToken(await getMessagingToken());

    return { ok: true, message: "تم تفعيل الإشعارات على هذا الجهاز." };
  } catch (error) {
    console.error("Web push enable error:", error);
    return { ok: false, message: "تعذر تفعيل الإشعارات. حاول مرة أخرى." };
  }
}

/** تجديد رمز الجهاز تلقائياً عند فتح التطبيق إذا كان الإذن ممنوحاً. */
export function startWebPushSync(): () => void {
  if (getWebPushStatus() !== "granted") return () => {};

  let active = true;

  const run = async () => {
    try {
      const token = await getMessagingToken();
      if (active) await saveToken(token);
    } catch (error) {
      console.warn("Web push sync failed:", error);
    }
  };

  void supabase.auth.getSession().then(({ data }) => {
    if (active && data.session) void run();
  });

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (session && event === "SIGNED_IN") void run();
  });

  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}
