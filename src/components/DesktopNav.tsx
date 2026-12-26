import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Heart,
  Home as HomeIcon,
  LogIn,
  Megaphone,
  MessageCircle,
  Plus,
  Store,
  UserRound,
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
  const [loggedIn, setLoggedIn] = useState(false);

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
          <Link
            to="/add-ad"
            className="flex items-center gap-1.5 rounded-xl bg-brand-gold px-4 py-2.5 text-sm font-black text-brand-dark shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
          >
            <Plus size={17} strokeWidth={2.6} />
            انشر إعلانك
          </Link>

          {loggedIn ? (
            <Link
              to="/account"
              aria-current={accountActive ? "page" : undefined}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-all duration-200 ${
                accountActive
                  ? "border-brand bg-brand text-white"
                  : "border-brand-border bg-white text-brand-dark hover:border-brand/50 hover:bg-brand-light/60"
              }`}
            >
              <UserRound size={17} />
              حسابي
            </Link>
          ) : (
            <Link
              to="/auth"
              className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-brand-dark"
            >
              <LogIn size={17} />
              تسجيل الدخول
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
