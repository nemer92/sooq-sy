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
    data: { link: data.link || "", type: data.type || "" },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  // نفتح روابط الإعلانات فقط من نفس الموقع، وغير ذلك الصفحة الرئيسية
  let target = "/";

  try {
    const link = event.notification.data && event.notification.data.link;

    if (link) {
      const url = new URL(link, self.location.origin);

      if (url.origin === self.location.origin && /^\/ad\/[^/]+\/?$/.test(url.pathname)) {
        target = url.pathname;
      }
    }
  } catch (_) {
    target = "/";
  }

  // نستخدم مساراً نسبياً (وليس رابطاً كاملاً): على iOS الرابط الكامل قد يُفتح في Safari
  // بجلسة منفصلة عن التطبيق المثبّت فيطلب تسجيل الدخول.
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            return client.focus().then((focused) => {
              if (focused && "navigate" in focused && target !== "/") {
                return focused.navigate(target).catch(() => undefined);
              }

              return undefined;
            });
          }
        }

        return self.clients.openWindow(target);
      })
  );
});
