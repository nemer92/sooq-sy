import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Download,
  Gift,
  Headset,
  Heart,
  Home as HomeIcon,
  LogIn,
  LogOut,
  Megaphone,
  MessageCircle,
  Plus,
  Receipt,
  Settings as SettingsIcon,
  Store,
  UserRound,
  Wallet,
} from "lucide-react";
import { supabase } from "../lib/supabase";

type NavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
  requiresLogin?: boolean;
  match: (path: string) => boolean;
};

const ITEMS: NavItem[] = [
  {
    to: "/",
    label: "الرئيسية",
    icon: <HomeIcon size={17} />,
    match: (p) => p === "/",
  },
  {
    to: "/messages",
    label: "المحادثات",
    icon: <MessageCircle size={17} />,
    requiresLogin: true,
    match: (p) => p.startsWith("/messages"),
  },
  {
    to: "/my-ads",
    label: "إعلاناتي",
    icon: <Megaphone size={17} />,
    requiresLogin: true,
    match: (p) => p === "/my-ads" || p.startsWith("/edit-ad"),
  },
  {
    to: "/stores",
    label: "المتاجر",
    icon: <Store size={17} />,
    match: (p) => p === "/stores" || p.startsWith("/store/"),
  },
  {
    to: "/favorites",
    label: "المفضلة",
    icon: <Heart size={17} />,
    requiresLogin: true,
    match: (p) => p === "/favorites",
  },
];

const HIDDEN_PREFIXES = ["/admin", "/auth", "/device-key-test"];

/** شريط التنقل العلوي لشاشات الكمبيوتر والأجهزة اللوحية (md وما فوق). */
export default function DesktopNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // إغلاق القائمة عند النقر خارجها أو تغيير الصفحة
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  async function shareInvite() {
    setMenuOpen(false);

    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;

      if (!user) {
        navigate("/auth");
        return;
      }

      const { data: referral, error } = await supabase
        .from("referral_codes")
        .select("code")
        .eq("user_id", user.id)
        .single();

      if (error || !referral?.code) {
        alert("تعذر تحميل رابط الدعوة، حاول مرة أخرى.");
        return;
      }

      const basePath = window.location.pathname.startsWith("/sooq-sy") ? "/sooq-sy" : "";
      const link = `${window.location.origin}${basePath}/auth?ref=${encodeURIComponent(referral.code)}`;

      if (navigator.share) {
        await navigator.share({
          title: "انضم إلى Sooq.Sy",
          text: "شارك تطبيق سوق سوريا مع أصدقائك واربح النقاط!",
          url: link,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
        alert("تم نسخ رابط الدعوة. يمكنك إرساله لأصدقائك.");
      } else {
        window.prompt("انسخ رابط الدعوة:", link);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      alert("تعذرت مشاركة الرابط. حاول مرة أخرى.");
    }
  }

  async function logout() {
    setMenuOpen(false);

    const confirmed = await window.sooqConfirm("هل أنت متأكد أنك تريد تسجيل الخروج؟");
    if (!confirmed) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("تعذر تسجيل الخروج، حاول مرة أخرى.");
      return;
    }

    navigate("/");
  }

  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data }) => setLoggedIn(Boolean(data.session)));

    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setLoggedIn(Boolean(session))
    );

    return () => data.subscription.unsubscribe();
  }, []);

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const isHome = pathname === "/";
  const accountActive = pathname === "/account" || pathname === "/profile";

  return (
    <nav
      className="sooq-desktop-nav sticky top-0 z-[60] hidden border-b border-slate-100 bg-white/90 shadow-[0_2px_14px_rgba(15,23,42,0.04)] backdrop-blur-md md:block"
      aria-label="Main navigation"
    >
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-l from-transparent via-brand-gold/70 to-transparent" />

      <div className="mx-auto flex h-14 max-w-7xl items-center gap-1.5 px-5">
        {/* الشعار (يُخفى في الصفحة الرئيسية لأن لها شعارها) */}
        {!isHome && (
          <Link
            to="/"
            className="me-4 flex shrink-0 items-center gap-2.5 rounded-xl py-1 pe-3 transition hover:opacity-90"
          >
            <img
              src="/app-icon.png?v=1"
              alt="Sooq.Sy"
              className="h-9 w-9 rounded-xl bg-brand-light object-contain p-0.5 ring-1 ring-brand-border"
            />
            <span
              dir="ltr"
              translate="no"
              className="bg-gradient-to-r from-brand-dark via-brand to-brand-dark bg-clip-text text-lg font-black tracking-tight text-transparent"
            >
              Sooq.Sy
            </span>
          </Link>
        )}

        {/* الروابط */}
        <div className="flex items-center gap-1">
          {ITEMS.map((item) => {
            const active = item.match(pathname);
            const target = item.requiresLogin && !loggedIn ? "/auth" : item.to;

            return (
              <Link
                key={item.to}
                to={target}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-200 ${
                  active
                    ? "bg-brand-light text-brand-dark"
                    : "text-slate-600 hover:bg-slate-50 hover:text-brand"
                }`}
              >
                <span
                  className={`transition-transform duration-200 ${
                    active ? "text-brand" : "group-hover:-translate-y-0.5"
                  }`}
                >
                  {item.icon}
                </span>
                {item.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-[7px] h-[3px] rounded-full bg-brand-gold" />
                )}
              </Link>
            );
          })}
        </div>

        {/* الجهة الأخرى */}
        <div className="ms-auto flex items-center gap-2">
          {!isHome && (
            <Link
              to="/add-ad"
              className="flex items-center gap-1.5 rounded-xl bg-brand-gold px-4 py-2.5 text-sm font-black text-brand-dark shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
            >
              <Plus size={17} strokeWidth={2.6} />
              انشر إعلانك
            </Link>
          )}

          {loggedIn ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-all duration-200 ${
                  accountActive || menuOpen
                    ? "border-brand bg-brand text-white"
                    : "border-brand-border bg-white text-brand-dark hover:border-brand/50 hover:bg-brand-light/60"
                }`}
              >
                <UserRound size={17} />
                حسابي
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${menuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="sooq-nav-menu absolute end-0 top-full z-[70] mt-2 w-72 overflow-hidden rounded-2xl border border-slate-100 bg-white p-1.5 shadow-[0_18px_50px_rgba(15,60,45,0.16)]"
                >
                  {[
                    { to: "/account", icon: <UserRound size={17} />, label: "حسابي" },
                    { to: "/profile", icon: <UserRound size={17} />, label: "الملف الشخصي" },
                    { to: "/my-sales", icon: <Receipt size={17} />, label: "مبيعاتي وطلباتي" },
                    { to: "/wallet", icon: <Wallet size={17} />, label: "المحفظة" },
                    { to: "/support", icon: <Headset size={17} />, label: "خدمة العملاء" },
                    { to: "/settings", icon: <SettingsIcon size={17} />, label: "الإعدادات" },
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:bg-brand-light hover:text-brand-dark"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-brand">
                        {item.icon}
                      </span>
                      {item.label}
                    </Link>
                  ))}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void shareInvite()}
                    className="mt-1 flex w-full items-center gap-3 rounded-xl border border-brand-border bg-brand-light/60 px-3 py-2.5 text-start text-sm font-bold text-brand-dark transition-colors hover:bg-brand-light"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-brand-gold-dark">
                      <Gift size={17} />
                    </span>
                    <span className="flex-1">
                      شارك التطبيق واربح نقاط
                      <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                        ادعُ أصدقاءك واكسب المكافآت
                      </span>
                    </span>
                  </button>

                  <div className="my-1.5 h-px bg-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void logout()}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-bold text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50">
                      <LogOut size={17} />
                    </span>
                    تسجيل الخروج
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <a
                href="https://sooq-sy.pages.dev/app.apk"
                download="Sooq-SY.apk"
                className="flex items-center gap-2 rounded-xl border border-brand-border bg-brand-light/60 px-3.5 py-2.5 text-sm font-bold text-brand-dark transition-all duration-200 hover:bg-brand-light"
              >
                <Download size={17} />
                تحميل تطبيق Sooq.Sy
              </a>

              <Link
                to="/auth"
                className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-brand-dark"
              >
                <LogIn size={17} />
                تسجيل الدخول
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
