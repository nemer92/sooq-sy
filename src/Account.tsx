
import { useEffect, useState } from "react";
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
  const [showProgramInfo, setShowProgramInfo] = useState(false);
  const [, setLiveUpdateState] = useState(getLiveUpdateState);
  useEffect(() => {
    setLiveUpdateState(getLiveUpdateState());

    return subscribeLiveUpdate(() => {
      const nextState = getLiveUpdateState();
      setLiveUpdateState(nextState);

      if (nextState.message) {
        setUpdateMessage(nextState.message);
      }

      setUpdating(
        nextState.status === "checking" ||
        nextState.status === "downloading" ||
        nextState.status === "applying"
      );
    });
  }, []);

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
      window.alert("طھط¹ط°ط± طھط­ظ…ظٹظ„ ط±ط§ط¨ط· ط§ظ„ط¯ط¹ظˆط©طŒ ط­ط§ظˆظ„ ظ…ط±ط© ط£ط®ط±ظ‰.");
      return;
    }

    const basePath = window.location.pathname.startsWith("/sooq-sy")
      ? "/sooq-sy"
      : "";

    const link = `${window.location.origin}${basePath}/auth?ref=${encodeURIComponent(data.code)}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "ط§ظ†ط¶ظ… ط¥ظ„ظ‰ Sooq.Sy",
          text: "ط´ط§ط±ظƒ طھط·ط¨ظٹظ‚ ط³ظˆظ‚ ط³ظˆط±ظٹط§ ظ…ط¹ ط£طµط¯ظ‚ط§ط¦ظƒ ظˆط§ط±ط¨ط­ ط§ظ„ظ†ظ‚ط§ط·!",
          url: link,
        });
      } else {
        await navigator.clipboard.writeText(link);
        window.alert("طھظ… ظ†ط³ط® ط±ط§ط¨ط· ط§ظ„ط¯ط¹ظˆط©.");
      }
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "AbortError") {
        window.alert("طھط¹ط°ط±طھ ظ…ط´ط§ط±ظƒط© ط§ظ„ط±ط§ط¨ط·.");
      }
    }
  };

  const signOut = async () => {
    const confirmed = await window.sooqConfirm(
      "ظ‡ظ„ ط£ظ†طھ ظ…طھط£ظƒط¯ ط£ظ†ظƒ طھط±ظٹط¯ طھط³ط¬ظٹظ„ ط§ظ„ط®ط±ظˆط¬طں"
    );

    if (!confirmed) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      window.alert("طھط¹ط°ط± طھط³ط¬ظٹظ„ ط§ظ„ط®ط±ظˆط¬طŒ ط­ط§ظˆظ„ ظ…ط±ط© ط£ط®ط±ظ‰.");
      return;
    }

    navigate("/");
  };

  const runUpdate = async () => {
    setUpdating(true);
    setUpdateMessage("ط¬ط§ط±ظچ ظپط­طµ ط§ظ„طھط­ط¯ظٹط«ط§طھ...");

    try {
      await checkForLiveUpdate();
      setUpdateMessage(
        getLiveUpdateState().message || "طھظ… ظپط­طµ ط§ظ„طھط­ط¯ظٹط«ط§طھ."
      );
    } catch {
      setUpdateMessage("طھط¹ط°ط± ظپط­طµ ط§ظ„طھط­ط¯ظٹط«ط§طھ ط­ط§ظ„ظٹط§ظ‹.");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#f7f9f8]"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50">
            <LoaderCircle
              className="animate-spin text-emerald-700"
              size={28}
            />
          </div>
          <p className="text-xs font-semibold text-slate-400">
            ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط­ط³ط§ط¨ظƒ...
          </p>
        </div>
      </main>
    );
  }

  const options = [
    {
      label: "ط§ظ„ظ…ظ„ظپ ط§ظ„ط´ط®طµظٹ",
      note: "طھط¹ط¯ظٹظ„ ط¨ظٹط§ظ†ط§طھظƒ ظˆظ…ط¹ظ„ظˆظ…ط§طھ ط­ط³ط§ط¨ظƒ",
      icon: UserRound,
      color: "bg-emerald-50 text-emerald-700",
      action: () => navigate("/profile"),
    },
    {
      label: "ط§ظ„ظ…ط­ظپط¸ط©",
      note: "ط±طµظٹط¯ظƒ ظˆط­ط±ظƒط§طھ ط§ظ„ظ…ط­ظپط¸ط©",
      icon: Wallet,
      color: "bg-amber-50 text-amber-700",
      action: () => navigate("/wallet"),
    },
    {
      label: "ط¥ط¯ط§ط±ط© ظ…طھط§ط¬ط±ظٹ",
      note: "ط¹ط±ط¶ ظ…طھط§ط¬ط±ظƒ ظˆط¥ط¯ط§ط±ط© ط¥ط¹ظ„ط§ظ†ط§طھظ‡ط§ ظˆط§ط´طھط±ط§ظƒط§طھظ‡ط§",
      icon: Store,
      color: "bg-teal-50 text-teal-700",
      action: () => navigate("/my-stores"),
    },
    {
      label: "ظ…ظپط¶ظ„طھظٹ",
      note: "ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„طھظٹ ط­ظپط¸طھظ‡ط§",
      icon: Heart,
      color: "bg-rose-50 text-rose-700",
      action: () => navigate("/favorites"),
    },
    {
      label: "ط®ط¯ظ…ط© ط§ظ„ط¹ظ…ظ„ط§ط،",
      note: "ظ†ط­ظ† ظ‡ظ†ط§ ظ„ظ…ط³ط§ط¹ط¯طھظƒ ظˆط§ظ„ط¥ط¬ط§ط¨ط© ط¹ظ† ط§ط³طھظپط³ط§ط±ط§طھظƒ",
      icon: Headset,
      color: "bg-sky-50 text-sky-700",
      action: () => (loggedIn ? navigate("/support") : navigate("/auth")),
    },
    {
      label: "ط§ظ„طھط¹ط±ظ‘ظپ ط¹ظ„ظ‰ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬",
      note: "ط§ظƒطھط´ظپ ط®ط¯ظ…ط§طھ ط§ظ„ظ…ظ†طµط© ظˆط·ط±ظٹظ‚ط© ط§ط³طھط®ط¯ط§ظ…ظ‡ط§",
      icon: BookOpen,
      color: "bg-violet-50 text-violet-700",
      action: () => setShowProgramInfo(true),
    },
  ];

  return (
    <>
      <main
        dir="rtl"
        className="min-h-screen bg-[#f7f9f8] px-3 pb-28 pt-5 sm:px-5 sm:pt-7"
      >
        <div className="mx-auto max-w-xl">
          {/* ط±ط£ط³ ط§ظ„طµظپط­ط© */}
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
        ط­ط³ط§ط¨ظƒ ط§ظ„ط´ط®طµظٹ
      </span>
    </div>

    <div className="mt-4">
      <h1 className="text-xl font-black tracking-tight sm:text-2xl">
        ط­ط³ط§ط¨ظٹ
      </h1>

      <p className="mt-1.5 max-w-sm text-xs leading-6 text-emerald-50/90">
        {loggedIn
          ? `ط£ظ‡ظ„ط§ظ‹ ${displayName || "ط¨ظƒ"}طŒ ظ…ظ† ظ‡ظˆظ† ظپظٹظƒ طھط¯ظٹط± ط­ط³ط§ط¨ظƒ ظˆطھطھط§ط¨ط¹ ط®ط¯ظ…ط§طھظƒ ط¨ط³ظ‡ظˆظ„ط©.`
          : "ط³ط¬ظ‘ظ„ ط§ظ„ط¯ط®ظˆظ„ ظ„ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ ط®ط¯ظ…ط§طھ ط­ط³ط§ط¨ظƒ ظˆط§ظ„ط§ط³طھظپط§ط¯ط© ظ…ظ† ظ…ط²ط§ظٹط§ ط³ظˆظ‚ ط³ظˆط±ظٹط§."}
      </p>
    </div>

    {!loggedIn && (
      <button
        type="button"
        onClick={() => navigate("/auth")}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-emerald-800 shadow-sm transition hover:bg-emerald-50 active:scale-[0.98]"
      >
        طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„
        <ChevronLeft size={16} />
      </button>
    )}

    {loggedIn && (
      <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-50">
        <ShieldCheck size={14} />
        ط­ط³ط§ط¨ظƒ ط¬ط§ظ‡ط² ظ„ط¥ط¯ط§ط±ط© ط®ط¯ظ…ط§طھظƒ
      </div>
    )}
  </div>
</header>

          {/* ط¹ظ†ظˆط§ظ† ط§ظ„ط®ط¯ظ…ط§طھ */}
          <div className="mb-3 flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-black text-slate-800">
                ط®ط¯ظ…ط§طھ ط§ظ„ط­ط³ط§ط¨
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                ظƒظ„ ظ…ط§ طھط­طھط§ط¬ظ‡ ظ„ط¥ط¯ط§ط±ط© ط­ط³ط§ط¨ظƒ ظ…ظ† ظ…ظƒط§ظ† ظˆط§ط­ط¯
              </p>
            </div>

            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
              <Sparkles size={16} />
            </span>
          </div>

          {/* ظ‚ط§ط¦ظ…ط© ط§ظ„ط®ط¯ظ…ط§طھ */}
          <div className="space-y-2.5">
            {options.map(({ label, note, icon: Icon, color, action }) => (
              <button
                key={label}
                type="button"
                onClick={action}
                className={itemClass}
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

          {/* ط§ظ„ظ…ط´ط§ط±ظƒط© ظˆطھط³ط¬ظٹظ„ ط§ظ„ط®ط±ظˆط¬ */}
          {loggedIn && (
            <section className="mt-6">
              <div className="mb-3 px-1">
                <h2 className="text-sm font-black text-slate-800">
                  ط®ظٹط§ط±ط§طھ ط¥ط¶ط§ظپظٹط©
                </h2>
                <p className="mt-1 text-[11px] text-slate-400">
                  ط´ط§ط±ظƒ ط§ظ„ظ…ظ†طµط© ط£ظˆ ط£ط¯ط± ط¬ظ„ط³ط© ط­ط³ط§ط¨ظƒ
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
                    ط´ط§ط±ظƒ ط§ظ„طھط·ط¨ظٹظ‚ ظˆط§ط±ط¨ط­ ظ†ظ‚ط§ط·
                  </span>
                  <span className="mt-1 block text-[11px] text-slate-500">
                    ط§ط¯ط¹ظڈ ط£طµط¯ظ‚ط§ط،ظƒ ظˆط§ظƒط³ط¨ ط§ظ„ظ…ظƒط§ظپط¢طھ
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
                    طھط³ط¬ظٹظ„ ط§ظ„ط®ط±ظˆط¬
                  </span>
                  <span className="mt-1 block text-[11px] text-slate-500">
                    طھط³ط¬ظٹظ„ ط§ظ„ط®ط±ظˆط¬ ظ…ظ† ط­ط³ط§ط¨ظƒ ط§ظ„ط­ط§ظ„ظٹ
                  </span>
                </span>

                <ChevronLeft size={18} className="shrink-0 text-rose-300" />
              </button>
            </section>
          )}

          {/* طھط­ط¯ظٹط« ط§ظ„طھط·ط¨ظٹظ‚ */}
          {Capacitor.isNativePlatform() && (
            <section className="mt-5 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
              <div className="flex items-center gap-3 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <RefreshCw size={20} />
                </span>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-slate-800">
                    طھط­ط¯ظٹط« ط§ظ„طھط·ط¨ظٹظ‚
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-500">
                    طھط£ظƒط¯ ظ…ظ† ط§ط³طھط®ط¯ط§ظ… ط£ط­ط¯ط« ط¥طµط¯ط§ط± ظ…طھط§ط­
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
                  ظپط­طµ
                </button>
              </div>

              {updateMessage && (
                <div className="border-t border-blue-50 bg-blue-50/60 px-4 py-3">
                  <p className="text-xs leading-6 text-blue-800">
                    {updateMessage}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* ط§ظ„ط¹ظˆط¯ط© ط¥ظ„ظ‰ ط§ظ„ط³ظˆظ‚ */}
          <button
            type="button"
            onClick={() => navigate("/")}
            className="mx-auto mt-7 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-emerald-700"
          >
            <ArrowRight size={15} />
            ط§ظ„ط¹ظˆط¯ط© ط¥ظ„ظ‰ ط§ظ„ط³ظˆظ‚
          </button>

          <p className="pb-3 pt-1 text-center text-[10px] font-medium text-slate-300">
            Sooq.Sy آ· ط³ظˆظ‚ ط³ظˆط±ظٹط§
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
            {/* ط±ط£ط³ ط§ظ„ظ†ط§ظپط°ط© */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-l from-emerald-50 via-white to-white px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <BookOpen size={19} />
                  </span>
                  <h2 className="text-lg font-black text-slate-900">
                    ظ…ط¹ظ„ظˆظ…ط§طھ Sooq.SY
                  </h2>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  ط¯ظ„ظٹظ„ظƒ ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…ظ†طµط© ظˆط§ظ„طھط¹ط±ظپ ط¹ظ„ظ‰ ط®ط¯ظ…ط§طھظ‡ط§
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="ط¥ط؛ظ„ط§ظ‚"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600"
              >
                <X size={20} />
              </button>
            </div>

            {/* ط§ظ„طھط¨ظˆظٹط¨ط§طھ */}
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
                ظ…ط¹ظ„ظˆظ…ط§طھ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬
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
                ط¹ظ† ط§ظ„ظ…ط¨ط±ظ…ط¬
              </button>
            </div>

            {/* ظ…ط­طھظˆظ‰ ط§ظ„ظ†ط§ظپط°ط© */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-[#fbfcfb] p-4 sm:p-6">
              {helpTab === "guide" ? (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-emerald-100 bg-gradient-to-l from-emerald-50 to-white p-5">
                    <div className="mb-2 flex items-center gap-2">
                      <Sparkles size={18} className="text-emerald-700" />
                      <h3 className="font-black text-emerald-800">
                        ط£ظ‡ظ„ط§ظ‹ ط¨ظƒ ظپظٹ Sooq.SY
                      </h3>
                    </div>
                    <p className="text-sm leading-7 text-slate-700">
                      Sooq.SY ظ…ظ†طµط© ظ„ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ظ…ط¨ظˆط¨ط© طھط³ط§ط¹ط¯ظƒ ط¹ظ„ظ‰ ط¹ط±ط¶ ط§ظ„ظ…ظ†طھط¬ط§طھ
                      ظˆط§ظ„ط®ط¯ظ…ط§طھ ظˆط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ظ…ط§ طھط¨ط­ط« ط¹ظ†ظ‡ ط¨ط³ظ‡ظˆظ„ط©.
                    </p>
                  </div>

                  {[
                    {
                      title: "ط§ظ„ط¨ط­ط« ط¹ظ† ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ",
                      description:
                        "طھطµظپط­ ط£ط­ط¯ط« ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھطŒ ظˆط§ط¨ط­ط« ط¨ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظƒظ„ظ…ط§طھ ط§ظ„ظ…ظپطھط§ط­ظٹط©طŒ ظˆط­ط¯ط¯ ط§ظ„طھطµظ†ظٹظپ ظˆط§ظ„ظ…ط­ط§ظپط¸ط© ظˆط§ظ„ظ…ط¯ظٹظ†ط© ظˆط­ط§ظ„ط© ط§ظ„ظ…ظ†طھط¬ ظ„ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ظ†ط§ط³ط¨ط©.",
                    },
                    {
                      title: "ط¥ط¶ط§ظپط© ط¥ط¹ظ„ط§ظ† ط¬ط¯ظٹط¯",
                      description:
                        "ظ…ظ† ط²ط± ط£ط¶ظپ ط¥ط¹ظ„ط§ظ†ظƒ ظٹظ…ظƒظ†ظƒ ط¥ط¯ط®ط§ظ„ ط¹ظ†ظˆط§ظ† ط§ظ„ط¥ط¹ظ„ط§ظ† ظˆظˆطµظپظ‡ ظˆطµظˆط±ظ‡ ظˆط³ط¹ط±ظ‡ ظˆطھط­ط¯ظٹط¯ ط§ظ„طھطµظ†ظٹظپ ظˆط§ظ„ظ…ظˆظ‚ط¹ ظˆط­ط§ظ„ط© ط§ظ„ظ…ظ†طھط¬طŒ ط«ظ… ط¥ط±ط³ط§ظ„ ط§ظ„ط¥ط¹ظ„ط§ظ† ظ„ظ„ظ…ط±ط§ط¬ط¹ط©.",
                    },
                    {
                      title: "ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ظ…ظ…ظٹط²ط© â­گ",
                      description:
                        "ط§ظ„ط¥ط¹ظ„ط§ظ† ط§ظ„ظ…ظ…ظٹط² ظٹط­طµظ„ ط¹ظ„ظ‰ طھظ…ظٹظٹط² ط¨طµط±ظٹ ظٹط³ط§ط¹ط¯ ط¹ظ„ظ‰ ط¥ط¨ط±ط§ط² ط§ظ„ط¥ط¹ظ„ط§ظ†. طھطھظˆظپط± ط®ظٹط§ط±ط§طھ ط§ظ„طھظ…ظٹظٹط² ظˆظپظ‚ ط§ظ„ط±طµظٹط¯ ظˆط§ظ„ط§ط´طھط±ط§ظƒ ط§ظ„ظ…طھط§ط­.",
                    },
                    {
                      title: "ط§ظ„ظ…طھط§ط¬ط±",
                      description:
                        "ظٹظ…ظƒظ†ظƒ ط¥ظ†ط´ط§ط، ظ…طھط¬ط± ظˆط¹ط±ط¶ ط¥ط¹ظ„ط§ظ†ط§طھظƒ ظ…ظ† ط®ظ„ط§ظ„ظ‡ ظˆط¥ط¯ط§ط±ط© ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ظ…طھط¬ط± ظˆظ…طھط§ط¨ط¹ط© ط­ط§ظ„ط© ط§ظ„ظ…طھط¬ط± ظˆط§ط´طھط±ط§ظƒظ‡.",
                    },
                    {
                      title: "ط¥ط¯ط§ط±ط© ط¥ط¹ظ„ط§ظ†ط§طھظƒ",
                      description:
                        "ظ…ظ† ظ‚ط³ظ… ط¥ط¹ظ„ط§ظ†ط§طھظٹ ظٹظ…ظƒظ†ظƒ ظ…طھط§ط¨ط¹ط© ط¥ط¹ظ„ط§ظ†ط§طھظƒ ظˆطھط¹ط¯ظٹظ„ظ‡ط§ ظˆط¥ط¯ط§ط±ط© ط­ط§ظ„طھظ‡ط§طŒ ظˆطھظ…ظٹظٹط² ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ظ…ط¤ظ‡ظ„ط© ط£ظˆ ط£ط±ط´ظپطھظ‡ط§.",
                    },
                    {
                      title: "ط§ظ„ظ…ظپط¶ظ„ط©",
                      description:
                        "ط£ط¶ظپ ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„طھظٹ طھظ‡ظ…ظƒ ط¥ظ„ظ‰ ط§ظ„ظ…ظپط¶ظ„ط© ط­طھظ‰ طھطھظ…ظƒظ† ظ…ظ† ط§ظ„ط±ط¬ظˆط¹ ط¥ظ„ظٹظ‡ط§ ط¨ط³ظ‡ظˆظ„ط© ظ„ط§ط­ظ‚ط§ظ‹.",
                    },
                    {
                      title: "ط§ظ„ط±ط³ط§ط¦ظ„ ظˆط§ظ„ظ…ط±ط§ط³ظ„ط§طھ",
                      description:
                        "طھظˆط§طµظ„ ظ…ط¹ ط£طµط­ط§ط¨ ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ظ…ظ† ط®ظ„ط§ظ„ ط§ظ„ط±ط³ط§ط¦ظ„طŒ ظˆطھط§ط¨ط¹ ظ…ط­ط§ط¯ط«ط§طھظƒ ظˆط§ظ„طھظ†ط¨ظٹظ‡ط§طھ ط§ظ„ط®ط§طµط© ط¨ط§ظ„ط±ط³ط§ط¦ظ„ ط§ظ„ط¬ط¯ظٹط¯ط©.",
                    },
                    {
                      title: "ط§ظ„طھط¨ط±ط¹ط§طھ",
                      description:
                        "ظٹظ…ظƒظ†ظƒ طھطµظپط­ ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„طھط¨ط±ط¹ط§طھ ط£ظˆ ط¥ط¶ط§ظپط© ط¥ط¹ظ„ط§ظ† طھط¨ط±ط¹ ظ…ظ† ط®ظ„ط§ظ„ ط§ظ„ط®ظٹط§ط±ط§طھ ط§ظ„ظ…طھط§ط­ط© ظپظٹ ط§ظ„ظ…ظ†طµط©.",
                    },
                    {
                      title: "ط¥ظٹظ‚ط§ظپ ط§ظ„ظ…طھط¬ط± ظˆط¥ط¹ظ„ط§ظ†ط§طھظ‡",
                      description:
                        "ظٹظ…ظƒظ† ظ„ظ…ط§ظ„ظƒ ط§ظ„ظ…طھط¬ط± ط¥ظٹظ‚ط§ظپ ظ…طھط¬ط±ظ‡ ظˆظپظ‚ ط§ظ„ط®ظٹط§ط±ط§طھ ط§ظ„ظ…طھط§ط­ط©طŒ ظ…ط¹ ط¥ظ…ظƒط§ظ†ظٹط© طھط­ط¯ظٹط¯ ط¸ظ‡ظˆط± ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ظ…طھط¬ط± ط£ظˆ ط¥ط®ظپط§ط¦ظ‡ط§ ط¨ط­ط³ط¨ ظˆط¶ط¹ ط§ظ„ط¥ظٹظ‚ط§ظپ.",
                    },
                    {
                      title: "ط§ظ„ط£ظ…ط§ظ† ظˆط§ظ„ط§ط³طھط®ط¯ط§ظ…",
                      description:
                        "طھط£ظƒط¯ ظ…ظ† طµط­ط© ظ…ط¹ظ„ظˆظ…ط§طھ ط§ظ„ط¥ط¹ظ„ط§ظ†طŒ ظˆطھظˆط§طµظ„ ط¨ط­ط°ط±طŒ ظˆظ„ط§ طھط´ط§ط±ظƒ ظƒظ„ظ…ط§طھ ط§ظ„ظ…ط±ظˆط± ط£ظˆ ط¨ظٹط§ظ†ط§طھظƒ ط§ظ„ط³ط±ظٹط© ظ…ط¹ ط£ظٹ ط´ط®طµ.",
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
                      ط´ظƒط±ط§ظ‹ ظ„ط§ط³طھط®ط¯ط§ظ…ظƒ Sooq.SY
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      ظ†طھظ…ظ†ظ‰ ظ„ظƒ طھط¬ط±ط¨ط© ط³ظ‡ظ„ط© ظˆظ…ظ…ظٹط²ط©.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-6 text-center">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 text-3xl font-black text-white shadow-lg shadow-emerald-200/70">
                      ط£
                    </div>

                    <h3 className="mt-4 text-xl font-black text-slate-900">
                      ط£ط­ظ…ط¯ ظˆظ„ظٹط¯ ط§ظ„ظ†ظ…ط±
                    </h3>

                    <p className="mt-2 text-sm font-bold text-emerald-700">
                      ظ…ط¨ط±ظ…ط¬ ظˆظ…ط·ظˆط± Sooq.SY
                    </p>

                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      ط£ط¹ظ…ظ„ ط¹ظ„ظ‰ طھط·ظˆظٹط± ظˆطھط­ط³ظٹظ† ظ…ظ†طµط© Sooq.SY ظ„طھظˆظپظٹط± طھط¬ط±ط¨ط© ط§ط³طھط®ط¯ط§ظ…
                      ط³ظ‡ظ„ط© ظˆظ…ظ†ط¸ظ…ط©طŒ ظˆظ…ط³ط§ط¹ط¯ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط¹ظ„ظ‰ ط§ظ„طھظˆط§طµظ„ ظˆظ†ط´ط±
                      ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ظˆط¥ط¯ط§ط±ط© ظ…طھط§ط¬ط±ظ‡ظ….
                    </p>
                  </div>

                  {/* ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ */}
                  <a
                    href="mailto:ahvip92@gmail.com"
                    className="group flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 transition hover:border-emerald-200 hover:bg-emerald-50/50"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Mail size={21} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-slate-400">
                        ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ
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

                  {/* ظˆط§طھط³ط§ط¨ */}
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
                        ط§ظ„ظ‡ط§طھظپ ظˆط§ظ„ظˆط§طھط³ط§ط¨
                      </p>
                      <p
                        dir="ltr"
                        className="mt-1 text-right text-sm font-bold text-slate-800"
                      >
                        0936534195
                      </p>
                    </div>

                    <span className="rounded-lg bg-green-50 px-2.5 py-1.5 text-[10px] font-bold text-green-700">
                      طھظˆط§طµظ„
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
                      ط²ظٹط§ط±ط© ط§ظ„ط­ط³ط§ط¨
                    </span>
                  </a>

                  <p className="rounded-2xl border border-slate-100 bg-white p-4 text-center text-xs leading-6 text-slate-500">
                    ط´ظƒط±ط§ظ‹ ظ„ط«ظ‚طھظƒظ… ط¨ظ€ Sooq.SYطŒ ظˆظ†ط³ط¹ط¯ ط¯ط§ط¦ظ…ط§ظ‹ ط¨ط§ظ‚طھط±ط§ط­ط§طھظƒظ…
                    ظˆظ…ظ„ط§ط­ط¸ط§طھظƒظ… ظ„طھط·ظˆظٹط± ط§ظ„ظ…ظ†طµط©.
                  </p>
                </div>
              )}
            </div>

            {/* ط£ط³ظپظ„ ط§ظ„ظ†ط§ظپط°ط© */}
            <div className="border-t border-slate-100 bg-white p-4">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700 active:scale-[0.99]"
              >
                ط¥ط؛ظ„ط§ظ‚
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
          setError("ظٹط±ط¬ظ‰ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ظ„ظ…ط´ط§ظ‡ط¯ط© ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ.");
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
        setError("طھط¹ط°ط± طھط­ظ…ظٹظ„ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط­ط§ظ„ظٹط§ظ‹.");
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
      className="min-h-screen bg-[#f7f9f8] px-3 pb-28 pt-5 sm:px-5"
    >
      <div className="mx-auto max-w-xl">
        <button
          type="button"
          onClick={() => navigate("/account")}
          className="mb-5 flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-emerald-700"
        >
          <ArrowRight size={15} />
          ط§ظ„ط¹ظˆط¯ط© ط¥ظ„ظ‰ ط­ط³ط§ط¨ظٹ
        </button>

        <div className="mb-5 rounded-3xl bg-gradient-to-l from-emerald-900 to-teal-600 p-5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <Bell size={23} />
            </span>
            <div>
              <h1 className="text-xl font-black">ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ</h1>
              <p className="mt-1 text-xs text-emerald-50">
                طھط§ط¨ط¹ ط¢ط®ط± ط§ظ„طھظ†ط¨ظٹظ‡ط§طھ ظˆط§ظ„طھط­ط¯ظٹط«ط§طھ ط§ظ„ط®ط§طµط© ط¨ظƒ
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-100 bg-white py-16 text-center">
            <LoaderCircle className="mx-auto animate-spin text-emerald-700" />
            <p className="mt-3 text-xs text-slate-400">
              ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ...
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
              ظ…ط§ ط¹ظ†ط¯ظƒ ط¥ط´ط¹ط§ط±ط§طھ ط­ط§ظ„ظٹط§ظ‹
            </p>
            <p className="mt-1 text-xs text-slate-400">
              ط±ط­ طھط¸ظ‡ط± ظ‡ظˆظ† ط£ظٹ طھظ†ط¨ظٹظ‡ط§طھ ط¬ط¯ظٹط¯ط© ط¨طھظˆطµظ„ظƒ.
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
                        {n?.title || "ط¥ط´ط¹ط§ط± ط¬ط¯ظٹط¯"}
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
      "ط§ظ„ط¨ط­ط« ط¹ظ† ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ",
      "طھطµظپط­ ط£ط­ط¯ط« ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ظˆط§ط¨ط­ط« ط¨ط§ظ„ظƒظ„ظ…ط§طھ ط§ظ„ظ…ظپطھط§ط­ظٹط©طŒ ظˆط­ط¯ط¯ ط§ظ„طھطµظ†ظٹظپ ظˆط§ظ„ظ…ط­ط§ظپط¸ط© ظˆط§ظ„ظ…ط¯ظٹظ†ط© ظ„ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ظ†ط§ط³ط¨ط©.",
    ],
    [
      "ط¥ط¶ط§ظپط© ط¥ط¹ظ„ط§ظ† ط¬ط¯ظٹط¯",
      "ظ…ظ† ط²ط± ط§ظ†ط´ط± ط¥ط¹ظ„ط§ظ†ظƒ ط£ط¯ط®ظ„ ط¹ظ†ظˆط§ظ† ط§ظ„ط¥ط¹ظ„ط§ظ† ظˆظˆطµظپظ‡ ظˆطµظˆط±ظ‡ ظˆط³ط¹ط±ظ‡طŒ ظˆط­ط¯ط¯ ط§ظ„طھطµظ†ظٹظپ ظˆط§ظ„ظ…ظˆظ‚ط¹ ظˆط­ط§ظ„ط© ط§ظ„ظ…ظ†طھط¬ ط«ظ… ط£ط±ط³ظ„ ط§ظ„ط¥ط¹ظ„ط§ظ† ظ„ظ„ظ…ط±ط§ط¬ط¹ط©.",
    ],
    [
      "ط¥ط¯ط§ط±ط© ط¥ط¹ظ„ط§ظ†ط§طھظƒ",
      "ظ…ظ† ظ‚ط³ظ… ط¥ط¹ظ„ط§ظ†ط§طھظٹ طھط§ط¨ط¹ ط¥ط¹ظ„ط§ظ†ط§طھظƒ ظˆط¹ط¯ظ‘ظ„ظ‡ط§ ظˆط£ط¯ط± ط­ط§ظ„طھظ‡ط§طŒ ظˆظ…ظٹظ‘ط² ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ظ…ط¤ظ‡ظ„ط© ط£ظˆ ط£ط±ط´ظپظ‡ط§.",
    ],
    [
      "ط§ظ„ظ…طھط§ط¬ط±",
      "ظٹظ…ظƒظ†ظƒ ط¥ظ†ط´ط§ط، ظ…طھط¬ط± ظˆط¹ط±ط¶ ط¥ط¹ظ„ط§ظ†ط§طھظƒ ظ…ظ† ط®ظ„ط§ظ„ظ‡ ظˆط¥ط¯ط§ط±ط© ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ظ…طھط¬ط± ظˆظ…طھط§ط¨ط¹ط© ط­ط§ظ„ط© ط§ظ„ط§ط´طھط±ط§ظƒ.",
    ],
    [
      "ط§ظ„ظ…ظپط¶ظ„ط©",
      "ط£ط¶ظپ ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„طھظٹ طھظ‡ظ…ظƒ ط¥ظ„ظ‰ ط§ظ„ظ…ظپط¶ظ„ط© ط­طھظ‰ طھط±ط¬ط¹ ط¥ظ„ظٹظ‡ط§ ط¨ط³ظ‡ظˆظ„ط© ظ„ط§ط­ظ‚ط§ظ‹.",
    ],
    [
      "ط§ظ„ط±ط³ط§ط¦ظ„ ظˆط§ظ„ط¥ط´ط¹ط§ط±ط§طھ",
      "طھظˆط§طµظ„ ظ…ط¹ ط£طµط­ط§ط¨ ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ظ…ظ† ط®ظ„ط§ظ„ ط§ظ„ط±ط³ط§ط¦ظ„طŒ ظˆطھط§ط¨ط¹ ط§ظ„طھظ†ط¨ظٹظ‡ط§طھ ط§ظ„ظ…طھط¹ظ„ظ‚ط© ط¨ط­ط³ط§ط¨ظƒ ظˆط¥ط¹ظ„ط§ظ†ط§طھظƒ.",
    ],
  ];

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#f7f9f8] px-3 pb-28 pt-5 sm:px-5"
    >
      <div className="mx-auto max-w-xl">
        <button
          type="button"
          onClick={() => navigate("/account")}
          className="mb-5 flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-emerald-700"
        >
          <ArrowRight size={15} />
          ط§ظ„ط¹ظˆط¯ط© ط¥ظ„ظ‰ ط­ط³ط§ط¨ظٹ
        </button>

        <header className="mb-5 rounded-3xl bg-gradient-to-l from-emerald-900 to-teal-600 p-5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <BookOpen size={23} />
            </span>
            <div>
              <h1 className="text-xl font-black">
                ط§ظ„طھط¹ط±ظ‘ظپ ط¹ظ„ظ‰ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬
              </h1>
              <p className="mt-1 text-xs text-emerald-50">
                ط¯ظ„ظٹظ„ ط³ط±ظٹط¹ ظ„ط§ط³طھط®ط¯ط§ظ… ط³ظˆظ‚ ط³ظˆط±ظٹط§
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
