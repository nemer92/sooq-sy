import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./lib/supabase";
import { loadAdsCached, subscribeToAdsUpdates, invalidateAdsCache } from "./lib/adCache";
import {
  Eye,
  CalendarDays,
  Star,
  Store,
  Tag,
  Plus,
  Trash2,
  Pencil,
  Archive,
  RotateCcw,
  Sparkles,
  MapPin,
} from "lucide-react";

type Ad = {
  id: string;
  title: string;
  price: number | null;
  currency: string;
  status: string;
  created_at: string;
  published_at: string | null;
  rejection_reason: string | null;
  categories: { name_ar: string } | null;
  cities: { name_ar: string } | null;
  listing_type: string;
  is_featured: boolean;
  store_id: string | null;
  images: string[];
};

const statusInfo: Record<string, { label: string; color: string; dot: string }> = {
  pending: {
    label: "قيد المراجعة",
    color: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
  },
  approved: {
    label: "مقبول ومنشور",
    color: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
  },
  rejected: {
    label: "مرفوض",
    color: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
  },
  sold: {
    label: "مباع",
    color: "border-sky-200 bg-sky-50 text-sky-800",
    dot: "bg-sky-500",
  },
  archived: {
    label: "مؤرشف",
    color: "border-slate-200 bg-slate-100 text-slate-700",
    dot: "bg-slate-400",
  },
};

const filterItems = [
  { key: "all", label: "الكل" },
  { key: "approved", label: "منشورة" },
  { key: "pending", label: "قيد المراجعة" },
  { key: "rejected", label: "مرفوضة" },
  { key: "archived", label: "مؤرشفة" },
  { key: "sold", label: "مباعة" },
] as const;

export default function MyAds() {
  const navigate = useNavigate();

  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState<
    "all" | "approved" | "pending" | "archived" | "rejected" | "sold"
  >("all");

  const counts = {
    all: ads.length,
    approved: ads.filter((ad) => ad.status === "approved").length,
    pending: ads.filter((ad) => ad.status === "pending").length,
    archived: ads.filter((ad) => ad.status === "archived").length,
    rejected: ads.filter((ad) => ad.status === "rejected").length,
    sold: ads.filter((ad) => ad.status === "sold").length,
  };

  const filteredAds =
    activeFilter === "all"
      ? ads
      : ads.filter((ad) => ad.status === activeFilter);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    async function loadMyAds() {
      try {
        const { data: sessionData } = await supabase.auth.getSession();

        if (!active) return;

        if (!sessionData.session) {
          navigate("/auth", {
            state: { from: "/my-ads" },
          });
          return;
        }

        const userId = sessionData.session.user.id;
        const cacheKey = `my-ads:${userId}`;

        const fetchMyAds = async () => {
          const { data, error } = await supabase
            .from("ads")
            .select(`
              id,
              title,
              price,
              currency,
              status,
              created_at,
              published_at,
              rejection_reason,
              categories(name_ar),
              cities(name_ar),
              listing_type,
              is_featured,
              store_id,
              ad_images(
                image_path,
                sort_order
              )
            `)
            .eq("user_id", userId)
            .order("created_at", { ascending: false });

          if (error) throw error;
          return { ads: data ?? [] };
        };

        const applyAds = async (result: { ads: any[] }) => {
          if (!active) return;

          const adsWithImages = await Promise.all(
            result.ads.map(async (ad: any) => {
              const sortedImages = [...(ad.ad_images ?? [])].sort(
                (a: any, b: any) =>
                  (a.sort_order ?? 0) - (b.sort_order ?? 0)
              );

              const imageResults = await Promise.all(
                sortedImages.map(async (image: any) => {
                  const { data: signedData } = await supabase.storage
                    .from("ad-images")
                    .createSignedUrl(image.image_path, 3600);

                  return signedData?.signedUrl ?? "";
                })
              );

              return {
                ...ad,
                images: imageResults.filter(Boolean),
              };
            })
          );

          if (active) setAds(adsWithImages as Ad[]);
        };

        const refreshMyAds = () => {
          void loadAdsCached<{ ads: any[] }>(
            cacheKey,
            fetchMyAds,
            (result) => {
              void applyAds(result).catch((error) =>
                console.error("خطأ تحديث إعلانات المستخدم:", error)
              );
            }
          ).catch((error) =>
            console.error("خطأ تحديث كاش إعلانات المستخدم:", error)
          );
        };

        unsubscribe = subscribeToAdsUpdates(refreshMyAds);

        await loadAdsCached<{ ads: any[] }>(
          cacheKey,
          fetchMyAds,
          (result) => {
            void applyAds(result).catch((error) =>
              console.error("خطأ عرض إعلانات المستخدم:", error)
            );
          }
        );
      } catch (err) {
        console.error("خطأ تحميل إعلانات المستخدم:", err);

        if (active) {
          setError("تعذر تحميل إعلاناتك. حاول مرة أخرى.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadMyAds();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigate]);

  async function invalidateCurrentUserAdsCache() {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (userId) invalidateAdsCache(`my-ads:${userId}`);
  }

  async function deleteAd(adId: string) {
    let stage = "التحقق من الحساب";

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const user = sessionData.session?.user;

      if (!user) {
        navigate("/auth");
        return;
      }

      stage = "جلب صور الإعلان";

      const { data: imagesData, error: imagesError } = await supabase
        .from("ad_images")
        .select("image_path")
        .eq("ad_id", adId);

      if (imagesError) throw imagesError;

      const imagePaths = (imagesData || []).map(
        (image) => image.image_path
      );

      stage = "التحقق من صلاحية حذف الإعلان";

      const { data: adData, error: adCheckError } = await supabase
        .from("ads")
        .select("id")
        .eq("id", adId)
        .eq("user_id", user.id)
        .in("status", ["pending", "rejected"])
        .maybeSingle();

      if (adCheckError) throw adCheckError;

      if (!adData) {
        alert("لم يتم العثور على الإعلان أو أنه لم يعد قابلاً للحذف.");
        return;
      }

      stage = "حذف الإعلان من قاعدة البيانات";

      const { data: deletedAds, error: deleteError } = await supabase
        .from("ads")
        .delete()
        .eq("id", adId)
        .eq("user_id", user.id)
        .in("status", ["pending", "rejected"])
        .select("id");

      if (deleteError) throw deleteError;

      if (!deletedAds || deletedAds.length === 0) {
        throw new Error("لم تحذف قاعدة البيانات أي سجل للإعلان.");
      }

      await invalidateCurrentUserAdsCache();

      setAds((previousAds) =>
        previousAds.filter((ad) => ad.id !== adId)
      );

      if (imagePaths.length > 0) {
        stage = "تنظيف صور الإعلان";

        const { error: storageError } = await supabase.storage
          .from("ad-images")
          .remove(imagePaths);

        if (storageError) {
          console.error("فشل حذف صور الإعلان:", storageError);
          alert("تم حذف الإعلان بنجاح، لكن تعذر حذف بعض الصور من التخزين.");
          return;
        }
      }

      alert("تم حذف الإعلان بنجاح.");
    } catch (error) {
      console.error("مرحلة فشل الحذف:", stage);
      console.error("تفاصيل الخطأ:", error);
      alert(`تعذر حذف الإعلان أثناء: ${stage}. راجع Console لمعرفة السبب.`);
    }
  }

  async function updateAdStatus(
    adId: string,
    newStatus: "sold" | "archived"
  ) {
    try {
      const { error } = await supabase.rpc("set_own_ad_status", {
        p_ad_id: adId,
        p_status: newStatus,
      });

      if (error) throw error;

      await invalidateCurrentUserAdsCache();
      setAds((previousAds) =>
        previousAds.map((ad) =>
          ad.id === adId ? { ...ad, status: newStatus } : ad
        )
      );

      alert(
        newStatus === "sold"
          ? "تم وضع الإعلان كإعلان مباع."
          : "تم إغلاق الإعلان وأرشفته."
      );
    } catch (error) {
      console.error("خطأ تغيير حالة الإعلان:", error);
      alert("تعذر تغيير حالة الإعلان. حاول مرة أخرى.");
    }
  }

  async function republishAd(adId: string) {
    try {
      const { error } = await supabase.rpc("republish_own_ad", {
        p_ad_id: adId,
      });

      if (error) throw error;

      await invalidateCurrentUserAdsCache();
      setAds((previousAds) =>
        previousAds.map((ad) =>
          ad.id === adId ? { ...ad, status: "pending" } : ad
        )
      );

      alert("تمت إعادة الإعلان إلى قائمة المراجعة بنجاح.");
    } catch (error) {
      console.error("خطأ إعادة نشر الإعلان:", error);
      alert("تعذرت إعادة نشر الإعلان. حاول مرة أخرى.");
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f8f7] pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">

        </div>
      </header>

      <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8">
<section className="relative mb-4 overflow-hidden rounded-[24px] bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-600 p-4 text-white shadow-lg shadow-emerald-900/10 sm:mb-5 sm:p-5">
  <div className="pointer-events-none absolute -left-12 -top-16 h-40 w-40 rounded-full border-[22px] border-white/[0.06]" />
  <div className="pointer-events-none absolute -bottom-16 right-20 h-40 w-40 rounded-full bg-white/[0.05] blur-2xl" />

  <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0 flex-1">
      <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-50">
        <Sparkles size={13} />
        مساحة إدارة إعلاناتك
      </div>

      <h1 className="text-xl font-black tracking-tight sm:text-2xl">
        إعلاناتي
      </h1>

      <p className="mt-1.5 max-w-xl text-xs leading-6 text-emerald-50/90">
        كل إعلاناتك بمكان واحد. تابع حالة النشر، عدّل التفاصيل، وتحكم بإعلاناتك بكل سهولة.
      </p>

      {!loading && !error && (
        <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white">
          <Tag size={14} className="text-emerald-100" />
          مجموع إعلاناتك
          <span className="rounded-lg bg-white/15 px-2 py-0.5 font-black text-white">
            {ads.length}
          </span>
        </div>
      )}
    </div>

    <div className="relative grid grid-cols-2 gap-2 sm:min-w-[220px] sm:grid-cols-1">
      <Link
        to="/my-sales"
        state={{ from: "/my-ads" }}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[11px] font-bold text-white backdrop-blur-sm transition hover:bg-white/20 sm:text-xs"
      >
        <Store size={16} />
        مبيعاتي وطلباتي
      </Link>

      <Link
        to="/add-ad"
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-[11px] font-bold text-white backdrop-blur-sm transition hover:bg-white/25 sm:text-xs"
      >
        <Plus size={17} />
        أضف إعلاناً جديداً
      </Link>
    </div>
  </div>
</section>

        {!loading && !error && ads.length > 0 && (
          <section className="mb-6">
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <h2 className="text-sm font-black text-slate-800 sm:text-base">تصفية الإعلانات</h2>
                <p className="mt-1 text-[10px] text-slate-400 sm:text-xs">اختر الحالة لعرض الإعلانات المطابقة</p>
              </div>
              <span className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-slate-500 shadow-sm sm:text-xs">
                {filteredAds.length} نتيجة
              </span>
            </div>
            <div className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-2 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filterItems.map((item) => {
                const selected = activeFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveFilter(item.key as typeof activeFilter)}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      selected
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/15"
                        : "border-transparent bg-slate-50 text-slate-600 hover:border-emerald-100 hover:bg-emerald-50 hover:text-emerald-700"
                    }`}
                  >
                    {item.label}
                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${selected ? "bg-white/20 text-white" : "bg-white text-slate-500"}`}>
                      {counts[item.key]}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {loading && (
          <div className="rounded-3xl border border-slate-100 bg-white px-5 py-16 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50">
              <div className="h-6 w-6 animate-spin rounded-full border-[3px] border-emerald-100 border-t-emerald-600" />
            </div>
            <p className="text-sm font-bold text-slate-700">جارٍ تحميل إعلاناتك...</p>
            <p className="mt-1 text-xs text-slate-400">لحظات ونجهّز قائمتك</p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-sm text-rose-700 shadow-sm">
            {error}
          </div>
        )}

        {!loading && !error && ads.length === 0 && (
          <div className="rounded-[1.75rem] border border-dashed border-emerald-200 bg-white px-5 py-16 text-center shadow-sm">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-600">
              <Tag size={34} strokeWidth={1.6} />
            </div>
            <h2 className="text-xl font-black text-slate-800">ما عندك إعلانات حالياً</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              ابدأ بنشر إعلانك الأول على Sooq.sy، ورح تقدر تتابع حالته وتدير تفاصيله من هون.
            </p>
            <Link
              to="/add-ad"
              className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/15 transition hover:-translate-y-0.5 hover:bg-emerald-700"
            >
              <Plus size={18} />
              أضف إعلانك الآن
            </Link>
          </div>
        )}

        {!loading && !error && ads.length > 0 && filteredAds.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white px-5 py-14 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
              <Tag size={26} />
            </div>
            <h2 className="font-bold text-slate-700">لا توجد إعلانات بهذه الحالة</h2>
            <p className="mt-1 text-sm text-slate-500">جرّب اختيار حالة أخرى لعرض إعلاناتك.</p>
          </div>
        )}

        {!loading && !error && filteredAds.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {filteredAds.map((ad) => {
              const status = statusInfo[ad.status] ?? {
                label: ad.status,
                color: "border-slate-200 bg-slate-100 text-slate-700",
                dot: "bg-slate-400",
              };

              return (
                <article
                  key={ad.id}
                  className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_4px_18px_rgba(15,23,42,0.045)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(15,23,42,0.09)] sm:rounded-3xl ${
                    ad.is_featured ? "border-amber-200" : "border-slate-100"
                  }`}
                >
                  {ad.is_featured && (
                    <div className="flex items-center justify-center gap-1.5 border-b border-amber-100 bg-gradient-to-l from-amber-50 to-yellow-50 px-2 py-2 text-[10px] font-black text-amber-800 sm:text-xs">
                      <Star size={13} fill="currentColor" />
                      إعلان مميز
                    </div>
                  )}

                  <Link
                    to={`/ad/${ad.id}`}
                    className="group/image relative block aspect-[5/4] w-full overflow-hidden bg-slate-100"
                  >
                    {ad.images.length > 0 ? (
                      <img
                        src={ad.images[0]}
                        alt={ad.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover/image:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-slate-300">
                        <Tag size={42} strokeWidth={1.25} />
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/25 to-transparent" />
                    <span className={`absolute right-2.5 top-2.5 inline-flex max-w-[85%] items-center gap-1.5 truncate rounded-full border px-2.5 py-1.5 text-[9px] font-black shadow-sm backdrop-blur-sm sm:text-[10px] ${status.color}`}>
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${status.dot}`} />
                      {status.label}
                    </span>

                    {ad.store_id && (
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-violet-600/95 px-2.5 py-1.5 text-[9px] font-bold text-white shadow-sm sm:text-[10px]">
                        <Store size={11} />
                        متجر
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                    <div className="mb-2 flex min-w-0 items-center gap-1.5 text-[10px] font-medium text-slate-400 sm:text-xs">
                      <Tag size={12} className="shrink-0 text-emerald-600" />
                      <span className="truncate">{ad.categories?.name_ar ?? "غير محدد"}</span>
                    </div>

                    <Link to={`/ad/${ad.id}`}>
                      <h2 className="line-clamp-2 min-h-[2.6rem] text-xs font-black leading-5 text-slate-800 transition hover:text-emerald-700 sm:min-h-[3rem] sm:text-sm sm:leading-6">
                        {ad.title}
                      </h2>
                    </Link>

                    <div className="mt-2 min-h-6 text-sm font-black text-emerald-700 sm:text-base">
                      {ad.price !== null
                        ? `${ad.price.toLocaleString("en-US")} ${
                            ad.currency === "USD"
                              ? "دولار"
                              : ad.currency === "SYP"
                                ? "ليرة سورية"
                                : ad.currency
                          }`
                        : "السعر عند التواصل"}
                    </div>

                    <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-100 pt-2.5 text-[10px] text-slate-500 sm:text-[11px]">
                      <span className="flex min-w-0 items-center gap-1">
                        <MapPin size={12} className="shrink-0 text-slate-400" />
                        <span className="truncate">{ad.cities?.name_ar ?? "غير محدد"}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <CalendarDays size={12} className="shrink-0 text-slate-400" />
                        {new Date(ad.created_at).toLocaleDateString("ar-SY")}
                      </span>
                    </div>

                    {ad.status === "rejected" && ad.rejection_reason && (
                      <div className="mt-3 line-clamp-3 rounded-xl border border-rose-100 bg-rose-50/80 p-2.5 text-[10px] leading-5 text-rose-700 sm:text-xs">
                        <span className="font-black">سبب الرفض:</span>{" "}
                        {ad.rejection_reason}
                      </div>
                    )}

                    <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
                      {ad.status === "approved" && (
                        <>
                          <Link
                            to={`/ad/${ad.id}`}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-emerald-100 bg-emerald-50/70 px-2 py-2 text-[10px] font-bold text-emerald-800 transition hover:border-emerald-200 hover:bg-emerald-100 sm:text-xs"
                          >
                            <Eye size={13} />
                            عرض الإعلان
                          </Link>

                          <button
                            type="button"
                            onClick={async () => {
                              const confirmed = await window.sooqConfirm(
                                "هل تريد إغلاق وأرشفته؟"
                              );

                              if (confirmed) {
                                updateAdStatus(ad.id, "archived");
                              }
                            }}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2 text-[10px] font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 sm:text-xs"
                          >
                            <Archive size={13} />
                            إغلاق
                          </button>

                          {ad.published_at && !ad.is_featured && !ad.store_id && (
                            <Link
                              to={`/featured-campaign/${ad.id}`}
                              className="col-span-2 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] font-bold text-amber-800 transition hover:bg-amber-100 sm:text-xs"
                            >
                              <Star size={13} fill="currentColor" />
                              تمييز الإعلان
                            </Link>
                          )}

                          {ad.is_featured && (
                            <span className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] font-bold text-amber-800 sm:text-xs">
                              <Star size={13} fill="currentColor" />
                              إعلان مميز
                            </span>
                          )}
                        </>
                      )}

                      {(ad.status === "sold" || ad.status === "archived") && (
                        <button
                          type="button"
                          onClick={async () => {
                            const confirmed = await window.sooqConfirm(
                              "هل تريد إعادة هذا الإعلان إلى قائمة المراجعة؟"
                            );

                            if (confirmed) {
                              republishAd(ad.id);
                            }
                          }}
                          className="col-span-2 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-2 text-[10px] font-bold text-emerald-800 transition hover:bg-emerald-100 sm:text-xs"
                        >
                          <RotateCcw size={13} />
                          إعادة النشر
                        </button>
                      )}

                      {(ad.status === "pending" ||
                        ad.status === "rejected" ||
                        ad.status === "approved") && (
                        <Link
                          to={`/edit-ad/${ad.id}`}
                          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-sky-100 bg-sky-50/70 px-2 py-2 text-[10px] font-bold text-sky-800 transition hover:border-sky-200 hover:bg-sky-100 sm:text-xs"
                        >
                          <Pencil size={13} />
                          تعديل
                        </Link>
                      )}

                      {(ad.status === "pending" || ad.status === "rejected") && (
                        <button
                          type="button"
                          onClick={async () => {
                            const confirmed = await window.sooqConfirm(
                              "هل أنت متأكد من حذف هذا الإعلان نهائياً؟ لا يمكن التراجع عن الحذف."
                            );

                            if (confirmed) {
                              deleteAd(ad.id);
                            }
                          }}
                          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-100 bg-rose-50/70 px-2 py-2 text-[10px] font-bold text-rose-700 transition hover:border-rose-200 hover:bg-rose-100 sm:text-xs"
                        >
                          <Trash2 size={13} />
                          حذف
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
