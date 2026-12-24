// تحويل بيانات الإشعار إلى مسار داخل التطبيق (للأندرويد والويب/الآيفون).

const TRUSTED_HOSTS = ["sooq-sy.pages.dev", "nemer92.github.io"];

// الصفحات المسموح فتحها من الإشعارات
const ALLOWED_PATHS: RegExp[] = [
  /^\/ad\/[^/]+\/?$/,
  /^\/user\/[^/]+\/?$/,
  /^\/messages(\/[^/]+)?\/?$/,
  /^\/(profile|my-ads|my-sales|stores|delivery-driver|support)\/?$/,
];

type NotificationData = Record<string, unknown> | null | undefined;

export function resolveNotificationPath(data: NotificationData): string | null {
  if (!data) return null;

  const type = typeof data.type === "string" ? data.type : "";
  const conversationId =
    typeof data.conversation_id === "string" ? data.conversation_id : "";
  const link = typeof data.link === "string" ? data.link.trim() : "";

  // رسالة جديدة: افتح المحادثة نفسها
  if (!link && type === "message" && conversationId) {
    return `/messages/${encodeURIComponent(conversationId)}`;
  }

  if (!link) return null;

  try {
    const url = new URL(link, window.location.origin);

    const trusted =
      url.origin === window.location.origin ||
      (url.protocol === "https:" && TRUSTED_HOSTS.includes(url.hostname));

    if (!trusted) return null;

    if (!ALLOWED_PATHS.some((pattern) => pattern.test(url.pathname))) {
      return null;
    }

    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

const PENDING_CACHE = "sooq-pending-link";
const PENDING_KEY = "/__pending-link";

/** يقرأ الرابط الذي حفظه service worker عند النقر على إشعار (ويحذفه). */
export async function takePendingNotificationData(): Promise<NotificationData> {
  try {
    if (typeof caches === "undefined") return null;

    const cache = await caches.open(PENDING_CACHE);
    const response = await cache.match(PENDING_KEY);

    if (!response) return null;

    await cache.delete(PENDING_KEY);

    const saved = (await response.json()) as {
      data?: Record<string, unknown>;
      at?: number;
    };

    // نتجاهل الطلبات القديمة (أكثر من دقيقتين)
    if (!saved.at || Date.now() - saved.at > 2 * 60 * 1000) return null;

    return saved.data ?? null;
  } catch {
    return null;
  }
}
