/* Service Worker لإشعارات الويب (آيفون PWA / المتصفحات) عبر Firebase Cloud Messaging */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

// إعدادات Firebase للويب (مفاتيح عامة وليست أسراراً)
firebase.initializeApp({
  apiKey: "AIzaSyAhtKYB9yevHM7ec8HEdSvvLMIVdldDXwo",
  authDomain: "sooq-sy-ca531.firebaseapp.com",
  projectId: "sooq-sy-ca531",
  storageBucket: "sooq-sy-ca531.firebasestorage.app",
  messagingSenderId: "171150571192",
  appId: "1:171150571192:web:44cfeb8331f28d002be64d",
});

const messaging = firebase.messaging();

// الرسائل تصل كـ data فقط ونعرض الإشعار بأنفسنا (مطلوب على iOS: كل push يجب أن يظهر إشعاراً)
messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};

  return self.registration.showNotification(data.title || "Sooq.Sy", {
    body: data.body || "",
    icon: "/logo.png",
    badge: "/favicon.png",
    dir: "rtl",
    lang: "ar",
    tag: data.user_notification_id || data.message_id || data.type || undefined,
    data: {
      link: data.link || "",
      type: data.type || "",
      conversation_id: data.conversation_id || "",
    },
  });
});

const PENDING_CACHE = "sooq-pending-link";

// نحفظ وجهة الإشعار ليقرأها التطبيق عند فتحه (على iOS لا يفتح openWindow الصفحة المطلوبة)
async function savePending(data) {
  try {
    const cache = await caches.open(PENDING_CACHE);

    await cache.put(
      "/__pending-link",
      new Response(JSON.stringify({ data, at: Date.now() }))
    );
  } catch (_) {
    // نتجاهل أخطاء التخزين
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const data = event.notification.data || {};

  event.waitUntil(
    (async () => {
      await savePending(data);

      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if ("focus" in client) {
          client.postMessage({ type: "sooq-open-link", data });
          return client.focus();
        }
      }

      return self.clients.openWindow("/");
    })()
  );
});
