import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import {
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Megaphone,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  Settings as SettingsIcon,
  Languages,
  Share,
  ShieldCheck,
  Smartphone,
  Sun,
} from "lucide-react";
import { supabase } from "./lib/supabase";
import { getThemeMode, setThemeMode, type ThemeMode } from "./lib/theme";
import { useLanguage } from "./lib/language";
import {
  enableWebPush,
  getWebPushStatus,
  type WebPushStatus,
} from "./webPush";

type Prefs = {
  push_all_enabled: boolean;
  push_messages_enabled: boolean;
  push_ads_enabled: boolean;
};

const DEFAULT_PREFS: Prefs = {
  push_all_enabled: true,
  push_messages_enabled: true,
  push_ads_enabled: true,
};

const cardClass =
  "overflow-hidden rounded-2xl border border-brand-border bg-white shadow-sm";
const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15";

/* ---------- مكونات صغيرة ---------- */

function SectionTitle({
  icon,
  title,
  note,
}: {
  icon: React.ReactNode;
  title: string;
  note?: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-brand-border/70 px-4 py-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="border-s-4 border-brand-gold ps-2.5 text-sm font-black text-brand-dark">
          {title}
        </h2>
        {note && <p className="mt-1 ps-3.5 text-[11px] text-slate-500">{note}</p>}
      </div>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      dir="ltr"
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
        checked ? "bg-brand" : "bg-slate-300"
      }`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full shadow transition-all duration-200 ${
          checked ? "left-[22px] bg-brand-gold" : "left-0.5 bg-white"
        }`}
      />
    </button>
  );
}

function ToggleRow({
  icon,
  title,
  note,
  checked,
  disabled,
  onChange,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3.5 ${
        disabled ? "opacity-60" : ""
      }`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600">
        {icon}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-slate-800">{title}</p>
        <p className="mt-0.5 text-[11px] leading-5 text-slate-500">{note}</p>
      </div>

      <Switch
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        label={title}
      />
    </div>
  );
}

/* ---------- تفعيل إشعارات الجهاز ---------- */

function DeviceNotifications() {
  const isNative = Capacitor.isNativePlatform();
  const [webStatus, setWebStatus] = useState<WebPushStatus>(() =>
    getWebPushStatus()
  );
  const [nativeGranted, setNativeGranted] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isNative) return;

    PushNotifications.checkPermissions()
      .then((result) => setNativeGranted(result.receive === "granted"))
      .catch(() => setNativeGranted(null));
  }, [isNative]);

  const granted = isNative ? nativeGranted === true : webStatus === "granted";

  async function handleEnable() {
    setBusy(true);
    setMessage("");

    try {
      if (isNative) {
        const result = await PushNotifications.requestPermissions();
        const ok = result.receive === "granted";

        setNativeGranted(ok);

        if (ok) {
          await PushNotifications.register();
          setMessage("تم تفعيل الإشعارات على هذا الجهاز.");
        } else {
          setMessage("تم رفض الإذن. فعّل الإشعارات من إعدادات الهاتف للتطبيق.");
        }
      } else {
        const result = await enableWebPush();
        setMessage(result.message);
        setWebStatus(getWebPushStatus());
      }
    } catch {
      setMessage("تعذر تفعيل الإشعارات. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  const unsupported =
    !isNative &&
    (webStatus === "unsupported" || webStatus === "not-configured");
  const needsInstall = !isNative && webStatus === "needs-install";
  const denied = !isNative && webStatus === "denied";

  return (
    <div>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            granted ? "bg-brand-light text-brand" : "bg-slate-50 text-slate-600"
          }`}
        >
          {granted ? <BellRing size={18} /> : <Smartphone size={18} />}
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-800">إشعارات الجهاز</p>
          <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
            {granted
              ? "مفعّلة على هذا الجهاز"
              : unsupported
                ? "غير مدعومة على هذا الجهاز أو المتصفح"
                : "فعّلها لتصلك التنبيهات حتى والتطبيق مغلق"}
          </p>
        </div>

        {granted ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand-light px-2.5 py-1 text-[11px] font-bold text-brand">
            <CheckCircle2 size={13} />
            مفعّلة
          </span>
        ) : (
          !unsupported &&
          !needsInstall &&
          !denied && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleEnable()}
              className="shrink-0 rounded-xl bg-brand px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {busy ? "جارٍ التفعيل..." : "تفعيل"}
            </button>
          )
        )}
      </div>

      {needsInstall && (
        <div className="mx-4 mb-3.5 rounded-xl border border-brand-border bg-brand-light/50 px-3.5 py-3 text-xs leading-6 text-brand-dark">
          <p className="flex items-center gap-1.5 font-bold">
            <Share size={14} />
            لتفعيل الإشعارات على الآيفون:
          </p>
          <ol className="mt-1 list-decimal pr-5">
            <li>افتح الموقع في Safari.</li>
            <li>اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».</li>
            <li>افتح التطبيق من الأيقونة وارجع لهذه الصفحة واضغط «تفعيل».</li>
          </ol>
          <p className="mt-1 text-[11px] text-slate-500">يتطلب iOS 16.4 أو أحدث.</p>
        </div>
      )}

      {denied && (
        <div className="mx-4 mb-3.5 rounded-xl border border-red-100 bg-red-50 px-3.5 py-3 text-xs leading-6 text-red-700">
          تم رفض الإذن سابقاً. فعّل الإشعارات لهذا الموقع من إعدادات الجهاز.
        </div>
      )}

      {message && (
        <div className="mx-4 mb-3.5 rounded-xl border border-brand-border bg-brand-light/50 px-3.5 py-3 text-xs leading-6 text-brand-dark">
          {message}
        </div>
      )}
    </div>
  );
}

/* ---------- الصفحة ---------- */

export default function Settings() {
  const navigate = useNavigate();
  const { language, direction, setLanguage } = useLanguage();

  const [theme, setTheme] = useState<ThemeMode>(() => getThemeMode());
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [prefsError, setPrefsError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;

      if (!user) {
        navigate("/auth", { replace: true });
        return;
      }

      if (!active) return;
      setUserId(user.id);

      const { data: row } = await supabase
        .from("notification_preferences")
        .select("push_all_enabled, push_messages_enabled, push_ads_enabled")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      if (row) setPrefs(row as Prefs);
      setLoading(false);
    }

    void load();

    return () => {
      active = false;
    };
  }, [navigate]);

  async function updatePrefs(patch: Partial<Prefs>) {
    if (!userId) return;

    const previous = prefs;
    const next = { ...prefs, ...patch };

    setPrefs(next);
    setPrefsError("");

    const { error } = await supabase.from("notification_preferences").upsert(
      { user_id: userId, ...next, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );

    if (error) {
      setPrefs(previous);
      setPrefsError("تعذر حفظ الإعداد. حاول مرة أخرى.");
    }
  }

  async function savePassword() {
    setPasswordError("");
    setPasswordMessage("");

    if (!currentPassword) {
      setPasswordError("أدخل كلمة المرور الحالية أولاً.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError("كلمة المرور يجب أن تتكون من 6 أحرف على الأقل.");
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError("كلمة المرور الجديدة يجب أن تختلف عن الحالية.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("كلمتا المرور غير متطابقتين.");
      return;
    }

    setSavingPassword(true);

    try {
      // نتحقق من كلمة المرور الحالية قبل التغيير
      const { data: sessionData } = await supabase.auth.getSession();
      const email = sessionData.session?.user.email;

      if (!email) {
        setPasswordError("انتهت الجلسة. سجّل الدخول من جديد ثم حاول مرة أخرى.");
        return;
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });

      if (verifyError) {
        setPasswordError("كلمة المرور الحالية غير صحيحة.");
        return;
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("تم تغيير كلمة المرور بنجاح.");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "تعذر تغيير كلمة المرور."
      );
    } finally {
      setSavingPassword(false);
    }
  }

  const allOn = prefs.push_all_enabled;

  return (
    <main
      dir={direction}
      className="min-h-screen bg-brand-bg px-3 pb-28 pt-5 sm:px-5 sm:pt-7"
    >
      <div className="mx-auto max-w-xl space-y-4 md:grid md:max-w-5xl md:grid-cols-2 md:items-start md:gap-4 md:space-y-0">
        {/* الرأس */}
        <header className="relative overflow-hidden rounded-[24px] md:col-span-2 bg-gradient-to-br from-brand-dark via-brand to-brand p-4 text-white shadow-lg">
          <div className="pointer-events-none absolute -left-12 -top-16 h-40 w-40 rounded-full border-[22px] border-white/[0.06]" />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-l from-transparent via-brand-gold to-transparent" />

          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="رجوع"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 transition hover:bg-white/20"
            >
              <ArrowRight size={20} />
            </button>

            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-lg font-black">
                <SettingsIcon size={19} className="text-brand-gold" />
                الإعدادات
              </h1>
              <p className="mt-0.5 text-[11px] text-white/75">
                المظهر والإشعارات وأمان الحساب
              </p>
            </div>
          </div>
        </header>

        {loading ? (
          <div className={`${cardClass} p-6 text-center text-sm text-slate-500 md:col-span-2`}>
            جارٍ التحميل...
          </div>
        ) : (
          <>
            {/* المظهر */}
            <section className={cardClass}>
              <SectionTitle
                icon={<Palette size={19} />}
                title="المظهر"
                note="اختر الوضع المريح لعينيك"
              />

              <div className="grid grid-cols-3 gap-2 px-4 py-4">
                {(
                  [
                    { mode: "light", label: "فاتح", icon: <Sun size={18} /> },
                    { mode: "dark", label: "ليلي", icon: <Moon size={18} /> },
                    {
                      mode: "system",
                      label: "تلقائي",
                      icon: <Monitor size={18} />,
                    },
                  ] as { mode: ThemeMode; label: string; icon: React.ReactNode }[]
                ).map((option) => {
                  const active = theme === option.mode;

                  return (
                    <button
                      key={option.mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setTheme(option.mode);
                        setThemeMode(option.mode);
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-bold transition ${
                        active
                          ? "border-brand bg-brand text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-brand/40"
                      }`}
                    >
                      <span className={active ? "text-brand-gold" : ""}>
                        {option.icon}
                      </span>
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <p className="border-t border-brand-border/70 bg-brand-light/40 px-4 py-3 text-[11px] leading-6 text-slate-500">
                «تلقائي» يتبع إعداد الوضع الليلي في جهازك.
              </p>
            </section>

            {/* اللغة */}
            <section className={cardClass}>
              <SectionTitle
                icon={<Languages size={19} />}
                title="اللغة"
                note="اختر لغة التطبيق"
              />

              <div className="grid grid-cols-2 gap-2 px-4 py-4">
                {(
                  [
                    { code: "ar", label: "العربية" },
                    { code: "en", label: "English" },
                  ] as { code: "ar" | "en"; label: string }[]
                ).map((option) => {
                  const active = language === option.code;

                  return (
                    <button
                      key={option.code}
                      type="button"
                      translate="no"
                      aria-pressed={active}
                      onClick={() => setLanguage(option.code)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold transition ${
                        active
                          ? "border-brand bg-brand text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-brand/40"
                      }`}
                    >
                      {active && (
                        <CheckCircle2 size={16} className="text-brand-gold" />
                      )}
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* الإشعارات */}
            <section className={cardClass}>
              <SectionTitle
                icon={<Bell size={19} />}
                title="الإشعارات"
                note="تحكّم بما يصلك من تنبيهات على هذا الحساب"
              />

              <div className="divide-y divide-brand-border/60">
                <DeviceNotifications />

                <ToggleRow
                  icon={allOn ? <Bell size={18} /> : <BellOff size={18} />}
                  title="كل الإشعارات"
                  note="أوقفها لإيقاف جميع إشعارات الهاتف بالكامل"
                  checked={allOn}
                  onChange={(value) =>
                    void updatePrefs({ push_all_enabled: value })
                  }
                />

                <ToggleRow
                  icon={<MessageCircle size={18} />}
                  title="إشعارات الرسائل"
                  note="تنبيه عند وصول رسالة جديدة في محادثاتك"
                  checked={prefs.push_messages_enabled}
                  disabled={!allOn}
                  onChange={(value) =>
                    void updatePrefs({ push_messages_enabled: value })
                  }
                />

                <ToggleRow
                  icon={<Megaphone size={18} />}
                  title="إشعارات الإعلانات"
                  note="قبول أو رفض إعلاناتك، وتنبيهات الإعلانات المرتبطة بك"
                  checked={prefs.push_ads_enabled}
                  disabled={!allOn}
                  onChange={(value) =>
                    void updatePrefs({ push_ads_enabled: value })
                  }
                />
              </div>

              {prefsError && (
                <p className="mx-4 mb-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  {prefsError}
                </p>
              )}

              <p className="border-t border-brand-border/70 bg-brand-light/40 px-4 py-3 text-[11px] leading-6 text-slate-500">
                الإيقاف يخص إشعارات الهاتف فقط. تنبيهات الحساب المهمة (المحفظة
                والتوثيق والطلبات) تصلك إلا إذا أوقفت «كل الإشعارات»، وستبقى
                جميع الإشعارات ظاهرة داخل التطبيق.
              </p>
            </section>

            {/* الأمان */}
            <section className={cardClass}>
              <SectionTitle
                icon={<ShieldCheck size={19} />}
                title="الأمان"
                note="غيّر كلمة المرور للحفاظ على أمان حسابك"
              />

              <div className="space-y-3 px-4 py-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    كلمة المرور الحالية
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={`${inputClass} pl-11`}
                      placeholder="أدخل كلمة المرور الحالية"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={
                        showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-brand"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    كلمة المرور الجديدة
                  </label>
                  <input
                    type={showPassword ? "text" : "password"}
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputClass}
                    placeholder="أدخل كلمة المرور الجديدة"
                    autoComplete="new-password"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    تأكيد كلمة المرور
                  </label>
                  <input
                    type={showPassword ? "text" : "password"}
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={inputClass}
                    placeholder="أعد إدخال كلمة المرور"
                    autoComplete="new-password"
                  />
                </div>

                {passwordError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                    {passwordError}
                  </p>
                )}

                {passwordMessage && (
                  <p className="rounded-xl bg-brand-light px-3 py-2 text-xs font-bold text-brand-dark">
                    {passwordMessage}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void savePassword()}
                  disabled={savingPassword}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3.5 text-sm font-black text-white shadow-sm transition hover:bg-brand-dark disabled:opacity-60"
                >
                  <LockKeyhole size={16} />
                  {savingPassword ? "جارٍ التحديث..." : "تغيير كلمة المرور"}
                </button>
              </div>
            </section>
          </>
        )}

        <p className="pt-1 text-center text-[10px] text-slate-400 md:col-span-2">
          Sooq.Sy · حسابك بأمان
        </p>
      </div>
    </main>
  );
}
