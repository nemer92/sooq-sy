import { useState } from "react";
import { Bell, BellRing, Share } from "lucide-react";
import { enableWebPush, getWebPushStatus, type WebPushStatus } from "../webPush";

/** بطاقة تفعيل إشعارات الجهاز للويب / آيفون (PWA). لا تظهر في تطبيق الأندرويد. */
export default function WebPushCard() {
  const [status, setStatus] = useState<WebPushStatus>(() => getWebPushStatus());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (status === "unsupported" || status === "not-configured") return null;

  const granted = status === "granted";

  async function handleEnable() {
    setBusy(true);
    setMessage("");

    const result = await enableWebPush();

    setMessage(result.message);
    setStatus(getWebPushStatus());
    setBusy(false);
  }

  return (
    <section className="mt-5 overflow-hidden rounded-2xl border border-brand-border bg-white shadow-sm">
      <div className="flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
          {granted ? <BellRing size={20} /> : <Bell size={20} />}
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-extrabold text-slate-800">
            إشعارات الجهاز
          </h3>
          <p className="mt-1 text-[11px] text-slate-500">
            {granted
              ? "الإشعارات مفعّلة على هذا الجهاز"
              : "استقبل إشعارات الرسائل والإدارة على هذا الجهاز"}
          </p>
        </div>

        {!granted && status !== "needs-install" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleEnable()}
            className="shrink-0 rounded-xl bg-brand px-3 py-2.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
          >
            {busy ? "جارٍ التفعيل..." : "تفعيل"}
          </button>
        )}
      </div>

      {status === "needs-install" && (
        <div className="border-t border-brand-border bg-brand-light/50 px-4 py-3 text-xs leading-6 text-brand-dark">
          <p className="flex items-center gap-1.5 font-bold">
            <Share size={14} />
            لتفعيل الإشعارات على الآيفون:
          </p>
          <ol className="mt-1 list-decimal pr-5">
            <li>افتح الموقع في Safari.</li>
            <li>اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».</li>
            <li>افتح التطبيق من الأيقونة وارجع لهذه الصفحة واضغط «تفعيل».</li>
          </ol>
          <p className="mt-1 text-[11px] text-slate-500">
            يتطلب iOS 16.4 أو أحدث.
          </p>
        </div>
      )}

      {status === "denied" && (
        <div className="border-t border-brand-border bg-red-50 px-4 py-3 text-xs leading-6 text-red-700">
          تم رفض الإذن سابقاً. فعّل الإشعارات لهذا الموقع من إعدادات الجهاز.
        </div>
      )}

      {message && (
        <div className="border-t border-brand-border bg-brand-light/50 px-4 py-3 text-xs leading-6 text-brand-dark">
          {message}
        </div>
      )}
    </section>
  );
}
