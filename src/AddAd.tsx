
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./lib/supabase";


import {
  ArrowRight,
  UploadCloud,
  X,
  Store,
  MapPin,
  Tag,
  ImagePlus,
  CircleDollarSign,
  Package,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Star,
} from "lucide-react";

type Category = {
  id: number;
  name_ar: string;
  parent_id: number | null;
};

type Governorate = {
  id: number;
  name_ar: string;
};

type City = {
  id: number;
  name_ar: string;
  governorate_id: number;
};

type StoreOption = {
  id: string;
  name: string;
  status: string;
  owner_disabled: boolean;
  admin_disabled: boolean;
};

type StoreQuota = {
  active: boolean;
  used: number;
  limit: number;
  remaining: number;
  featuredUsed: number;
  featuredLimit: number;
  featuredRemaining: number;
  endAt: string | null;
};

export default function AddAd() {
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(window.location.search);
  const initialType = searchParams.get("type");
  const requestedStoreId = searchParams.get("store_id");

  const [listingType] = useState<"sale" | "donation">(
    initialType === "donation" ? "donation" : "sale"
  );

  const [userId, setUserId] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [storeQuota, setStoreQuota] = useState<StoreQuota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(false);
  const [requestedFeatured, setRequestedFeatured] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [parentCategoryId, setParentCategoryId] = useState("");
  const subcategories = categories.filter(
    (category) => category.parent_id === Number(parentCategoryId)
  );
  const [governorateId, setGovernorateId] = useState("");
  const [cityId, setCityId] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [condition, setCondition] = useState("used");
  const [images, setImages] = useState<File[]>([]);

  const [loading, setLoading] = useState(true);
  const [allowNewAds, setAllowNewAds] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const submitLockRef = useRef(false);
  const [waitingForNetwork, setWaitingForNetwork] = useState(false);

  const submissionRef = useRef<{
    key: string;
    adId: string | null;
    preflightComplete: boolean;
    files: File[];
    storeId: string;
    listingType: "sale" | "donation";
    requestedFeatured: boolean;
    payload: Record<string, any>;
  } | null>(null);

  const filteredCities = governorateId
    ? cities.filter(
        (city) => city.governorate_id === Number(governorateId)
      )
    : [];

  async function getStoreQuota(storeId: string): Promise<StoreQuota> {
    const now = new Date().toISOString();

    const { data: subscription, error: subscriptionError } = await supabase
      .from("store_subscriptions")
      .select("id,ordinary_ads_limit,featured_ads_limit,end_at")
      .eq("store_id", storeId)
      .eq("status", "active")
      .lte("start_at", now)
      .gt("end_at", now)
      .order("end_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subscriptionError) throw subscriptionError;

    if (!subscription) {
      return {
        active: false,
        used: 0,
        limit: 0,
        remaining: 0,
        featuredUsed: 0,
        featuredLimit: 0,
        featuredRemaining: 0,
        endAt: null,
      };
    }

    const [
      { count: ordinaryCount, error: ordinaryError },
      { count: featuredCount, error: featuredError },
    ] = await Promise.all([
      supabase
        .from("store_ad_usage")
        .select("id", { count: "exact", head: true })
        .eq("subscription_id", subscription.id)
        .eq("ad_type", "ordinary"),

      supabase
        .from("store_ad_usage")
        .select("id", { count: "exact", head: true })
        .eq("subscription_id", subscription.id)
        .eq("ad_type", "featured"),
    ]);

    if (ordinaryError) throw ordinaryError;
    if (featuredError) throw featuredError;

    const used = ordinaryCount ?? 0;
    const limit = subscription.ordinary_ads_limit ?? 0;
    const featuredUsed = featuredCount ?? 0;
    const featuredLimit = subscription.featured_ads_limit ?? 0;

    return {
      active: true,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      featuredUsed,
      featuredLimit,
      featuredRemaining: Math.max(0, featuredLimit - featuredUsed),
      endAt: subscription.end_at,
    };
  }

  async function refreshStoreQuota(storeId: string) {
    setQuotaLoading(true);

    try {
      const quota = await getStoreQuota(storeId);
      setStoreQuota(quota);
      return quota;
    } catch (err) {
      setStoreQuota(null);
      throw err;
    } finally {
      setQuotaLoading(false);
    }
  }

  function handleGovernorateChange(value: string) {
    setGovernorateId(value);
    setCityId("");
    setError("");
  }

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      try {
        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session) {
          navigate("/auth", {
            state: {
              from: requestedStoreId
                ? `/add-ad?store_id=${requestedStoreId}`
                : "/add-ad",
            },
          });
          return;
        }

        const currentUserId = sessionData.session.user.id;

        if (mounted) setUserId(currentUserId);

        const { data: settings, error: settingsError } = await supabase
          .from("site_settings")
          .select("allow_new_ads")
          .eq("id", 1)
          .single();

        if (settingsError) {
          throw new Error("تعذر التحقق من إعدادات نشر الإعلانات.");
        }

        if (mounted) {
          setAllowNewAds(settings.allow_new_ads ?? true);
        }

        const [
          categoriesResult,
          governoratesResult,
          citiesResult,
          storesResult,
        ] = await Promise.all([
          supabase
            .from("categories")
            .select("id, name_ar, parent_id")
            .eq("is_active", true)
            .order("sort_order", { ascending: true }),

          supabase
            .from("governorates")
            .select("id, name_ar")
            .eq("is_active", true)
            .order("name_ar", { ascending: true }),

          supabase
            .from("cities")
            .select("id, name_ar, governorate_id")
            .eq("is_active", true)
            .order("name_ar", { ascending: true }),

          supabase
            .from("stores")
            .select("id,name,status,owner_disabled,admin_disabled")
            .eq("owner_id", currentUserId)
            .eq("status", "active")
            .eq("owner_disabled", false)
            .eq("admin_disabled", false)
            .order("created_at", { ascending: false }),
        ]);

        if (categoriesResult.error) {
          throw new Error("تعذر تحميل التصنيفات.");
        }

        if (governoratesResult.error) {
          throw new Error("تعذر تحميل المحافظات.");
        }

        if (citiesResult.error) {
          throw new Error("تعذر تحميل المدن.");
        }

        if (storesResult.error) {
          throw new Error("تعذر تحميل متاجرك.");
        }

        const activeCategories = categoriesResult.data ?? [];
        const activeCategoryIds = new Set(
          activeCategories.map((category) => category.id)
        );

        if (mounted) {
          setCategories(
            activeCategories.filter(
              (category) =>
                category.parent_id === null ||
                activeCategoryIds.has(category.parent_id)
            )
          );

          setGovernorates(governoratesResult.data ?? []);
          setCities(citiesResult.data ?? []);
          setStores(storesResult.data ?? []);
        }

        if (requestedStoreId) {
          const requestedStore = (storesResult.data ?? []).find(
            (store) => store.id === requestedStoreId
          );

          if (!requestedStore) {
            throw new Error(
              "لا يمكن النشر في هذا المتجر لأنه غير مفعّل أو موقوف من الإدارة."
            );
          }

          if (mounted) setSelectedStoreId(requestedStoreId);

          const quota = await getStoreQuota(requestedStoreId);

          if (mounted) {
            setStoreQuota(quota);

            if (!quota.active) {
              setError("اشتراك هذا المتجر غير فعّال. يرجى تجديد الاشتراك.");
            } else if (
              quota.remaining <= 0 &&
              quota.featuredRemaining <= 0
            ) {
              setError("استهلك المتجر كامل رصيد الإعلانات العادية والمميزة.");
            }
          }
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "تعذر تجهيز صفحة إضافة الإعلان."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadData();

    return () => {
      mounted = false;
    };
  }, [navigate, requestedStoreId]);

  async function handleStoreChange(storeId: string) {
    setSelectedStoreId(storeId);
    setStoreQuota(null);
    setRequestedFeatured(false);
    setError("");

    if (!storeId) return;

    const store = stores.find((item) => item.id === storeId);

    if (
      !store ||
      store.status !== "active" ||
      store.owner_disabled ||
      store.admin_disabled
    ) {
      setSelectedStoreId("");
      setError("لا يمكن النشر في متجر موقوف أو غير مفعّل.");
      return;
    }

    try {
      const quota = await refreshStoreQuota(storeId);

      if (!quota.active) {
        setError("اشتراك هذا المتجر غير فعّال. يرجى تجديد الاشتراك.");
      } else if (
        quota.remaining <= 0 &&
        quota.featuredRemaining <= 0
      ) {
        setError("استهلك المتجر كامل رصيد الإعلانات العادية والمميزة.");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر التحقق من رصيد المتجر."
      );
    }
  }

  function handleImages(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    const validFiles = selectedFiles.filter(
      (file) =>
        allowedTypes.includes(file.type) &&
        file.size <= 5 * 1024 * 1024
    );

    const remainingSlots = Math.max(0, 3 - images.length);
    const filesToAdd = validFiles.slice(0, remainingSlots);

    setImages((current) => [...current, ...filesToAdd].slice(0, 3));

    if (validFiles.length !== selectedFiles.length) {
      setError(
        "الصور يجب أن تكون JPG أو PNG أو WEBP، وبحجم لا يتجاوز 5 ميغابايت للصورة."
      );
    } else if (validFiles.length > remainingSlots) {
      setError("الحد الأقصى المسموح به هو 3 صور للإعلان الواحد.");
    } else {
      setError("");
    }

    event.target.value = "";
  }

  function removeImage(index: number) {
    setImages((current) => current.filter((_, i) => i !== index));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitLockRef.current) return;

    submitLockRef.current = true;
    setSaving(true);
    setWaitingForNetwork(false);
    setError("");
    setSuccess("");

    const stopWithError = (message: string) => {
      setError(message);
      setSaving(false);
      setWaitingForNetwork(false);
      submitLockRef.current = false;
    };

    try {
      if (!userId) {
        stopWithError("انتهت جلسة الدخول. يرجى تسجيل الدخول مجدداً.");
        navigate("/auth", {
          state: {
            from: selectedStoreId
              ? `/add-ad?store_id=${selectedStoreId}`
              : "/add-ad",
          },
        });
        return;
      }

      if (!navigator.onLine) {
        stopWithError("يرجى الاتصال بالإنترنت أولاً للتحقق من صلاحية نشر الإعلان.");
        return;
      }

      if (!categoryId || !governorateId || !cityId) {
        stopWithError("يرجى اختيار التصنيف والمحافظة والمدينة.");
        return;
      }

      const selectedCity = cities.find(
        (city) =>
          city.id === Number(cityId) &&
          city.governorate_id === Number(governorateId)
      );

      if (!selectedCity) {
        stopWithError("المدينة المختارة لا تتبع المحافظة المحددة. يرجى اختيار المدينة من جديد.");
        return;
      }

      if (title.trim().length < 5 || title.trim().length > 150) {
        stopWithError("عنوان الإعلان يجب أن يكون بين 5 و150 حرفاً.");
        return;
      }

      if (description.trim().length < 10) {
        stopWithError("وصف الإعلان يجب ألا يقل عن 10 أحرف.");
        return;
      }

      if (images.length < 1) {
        stopWithError("يرجى اختيار صورة واحدة على الأقل للإعلان.");
        return;
      }

      if (images.length > 3) {
        stopWithError("لا يمكن إضافة أكثر من 3 صور للإعلان الواحد.");
        return;
      }

      if (selectedStoreId && listingType === "donation") {
        stopWithError("إعلانات التبرع لا يمكن ربطها بمتجر.");
        return;
      }

      const numericPrice =
        listingType === "donation"
          ? 0
          : price.trim() === ""
            ? 0
            : Number(price);

      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        stopWithError("يرجى إدخال سعر صحيح.");
        return;
      }

      const { data: settings, error: settingsError } = await supabase
        .from("site_settings")
        .select("allow_new_ads")
        .eq("id", 1)
        .single();

      if (settingsError) throw settingsError;

      if (!settings.allow_new_ads) {
        setAllowNewAds(false);
        throw new Error("نشر الإعلانات متوقف مؤقتاً.");
      }

      if (selectedStoreId) {
        const { data: store, error: storeError } = await supabase
          .from("stores")
          .select("id,status,owner_disabled,admin_disabled")
          .eq("id", selectedStoreId)
          .eq("owner_id", userId)
          .maybeSingle();

        if (storeError) throw storeError;

        if (
          !store ||
          store.status !== "active" ||
          store.owner_disabled ||
          store.admin_disabled
        ) {
          setSelectedStoreId("");
          setStoreQuota(null);
          throw new Error("هذا المتجر موقوف حالياً، ولا يمكنك نشر إعلان جديد باسمه.");
        }

        const quota = await getStoreQuota(selectedStoreId);
        setStoreQuota(quota);

        if (!quota.active) {
          throw new Error("اشتراك المتجر غير فعّال. يرجى تجديد الاشتراك.");
        }

        if (requestedFeatured && quota.featuredRemaining <= 0) {
          throw new Error("لا يوجد رصيد متبقٍ للإعلانات المميزة في هذا المتجر.");
        }

        if (!requestedFeatured && quota.remaining <= 0) {
          throw new Error("لا يوجد رصيد متبقٍ للإعلانات العادية في هذا المتجر.");
        }
      }

      const key = crypto.randomUUID();

      const payload = {
        user_id: userId,
        category_id: Number(categoryId),
        city_id: Number(cityId),
        title: title.trim(),
        description: description.trim(),
        price: numericPrice,
        currency,
        listing_type: listingType,
        condition,
        store_id: selectedStoreId || null,
        requested_featured: selectedStoreId ? requestedFeatured : false,
      };

      const { enqueueAdUpload } = await import("./lib/adUploadQueue");

      await enqueueAdUpload({
        key,
        userId,
        payload,
        files: [...images],
      });

      setSaving(false);
      setWaitingForNetwork(false);
      submissionRef.current = null;

      window.alert("تم استلام طلبك وحفظ الصور على جهازك بنجاح. سيجري رفعها وإرسال الإعلان للمراجعة تلقائياً.");

      const { processPendingAdUploads } = await import("./lib/adUploadQueue");
      void processPendingAdUploads();

      navigate("/");
    } catch (err: any) {
      console.error("خطأ تجهيز طلب الإعلان:", err);
      stopWithError(
        err?.message ||
        err?.details ||
        err?.hint ||
        "تعذّر حفظ طلب الإعلان. لم يتم إرساله، يرجى المحاولة مجدداً."
      );
    }
  }
  const inputClass =
    "w-full rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-sm font-medium text-slate-800 shadow-[0_2px_8px_rgba(15,23,42,0.025)] outline-none transition duration-200 placeholder:font-normal placeholder:text-slate-400 hover:border-emerald-300 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10";

  const labelClass =
    "mb-2.5 block text-sm font-extrabold text-slate-700";

  const sectionClass =
    "rounded-[1.75rem] border border-white bg-white p-5 shadow-[0_14px_40px_rgba(15,23,42,0.055)] ring-1 ring-slate-200/60 sm:p-7";

  const selectedQuotaRemaining = requestedFeatured
    ? storeQuota?.featuredRemaining ?? 0
    : storeQuota?.remaining ?? 0;

  if (loading) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-brand-bg px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-4"
      >
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-10 py-8 shadow-sm">
          <RefreshCw size={28} className="animate-spin text-emerald-600" />
          <p className="text-sm font-bold text-slate-500">
            جارٍ تجهيز صفحة إضافة الإعلان...
          </p>
        </div>
      </main>
    );
  }

  if (!allowNewAds) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-brand-bg px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-4"
      >
        <div className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertCircle size={30} />
          </div>

          <h2 className="mt-5 text-xl font-black text-slate-800">
            نشر الإعلانات متوقف مؤقتاً
          </h2>

          <p className="mt-3 text-sm leading-7 text-slate-500">
            نعتذر منك، لا يمكن إضافة إعلانات جديدة في الوقت الحالي.
            يمكنك تصفح الإعلانات الموجودة والعودة لاحقاً.
          </p>

          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 font-bold text-white transition hover:bg-emerald-700"
          >
            <ArrowRight size={18} />
            العودة للرئيسية
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[radial-gradient(ellipse_at_50%_0%,rgba(16,185,129,0.12),transparent_38%),linear-gradient(180deg,#E5F0EC_0%,#FAF9F5_42%,#FAF9F5_100%)] pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:pb-16"
    >
      <header className="sticky top-0 z-30 border-b border-white/80 bg-white/85 shadow-[0_5px_25px_rgba(15,23,42,0.045)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4">
          <Link
            to={selectedStoreId ? `/store/${selectedStoreId}` : "/"}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-600 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
          >
            <ArrowRight size={19} />
            <span>
              {selectedStoreId ? "العودة للمتجر" : "العودة للرئيسية"}
            </span>
          </Link>

          <Link to="/" className="flex items-center gap-2">
            <span className="text-xl font-black tracking-tight text-emerald-700">
              Sooq.sy
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-800 text-white shadow-lg shadow-emerald-800/20">
              <Store size={19} />
            </span>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-5 sm:px-6 sm:pt-9">
        <div className="relative mb-6 overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-950 via-emerald-800 to-emerald-600 px-5 py-7 text-white shadow-[0_22px_55px_rgba(6,95,70,0.22)] sm:mb-8 sm:px-8 sm:py-9">
          <div className="pointer-events-none absolute -left-12 -top-16 h-56 w-56 rounded-full border-[28px] border-white/[0.055]" />
          <div className="pointer-events-none absolute -bottom-24 right-1/3 h-56 w-56 rounded-full bg-emerald-300/10 blur-2xl" />
          <div className="relative">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-emerald-50 backdrop-blur">
              <Sparkles size={14} />
              <span>سوقك أقرب وأسهل</span>
            </div>
            <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">
              {listingType === "donation"
                ? "أضف تبرعاً جديداً"
                : selectedStoreId
                  ? "إضافة منتج للمتجر"
                  : "أضف إعلانك الجديد"}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-emerald-50/90 sm:text-base">
              {listingType === "donation"
                ? "شارك غرضاً لم تعد بحاجة إليه، وساعد شخصاً آخر على الاستفادة منه."
                : selectedStoreId
                  ? "أضف منتجاً جديداً إلى متجرك ليصل إلى المهتمين."
                  : "أكمل تفاصيل إعلانك وأضف الصور، وخلي منتجك يوصل للمهتمين بسهولة."}
            </p>
            <div className="mt-7 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-full rounded-full bg-gradient-to-l from-lime-300 to-white" />
              </div>
              <span className="shrink-0 text-xs font-bold text-white/90">نموذج إضافة إعلان</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {listingType === "sale" && stores.length > 0 && (
            <section className="overflow-hidden rounded-[1.75rem] border border-emerald-100/80 bg-white shadow-[0_14px_40px_rgba(15,23,42,0.06)] ring-1 ring-white">
              <div className="flex items-center gap-3 border-b border-emerald-100/70 bg-gradient-to-l from-emerald-50 via-white to-white px-5 py-5 sm:px-7">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 shadow-sm ring-4 ring-emerald-50">
                  <Store size={20} />
                </div>
                <div>
                  <h2 className="font-black text-slate-800">
                    مكان نشر الإعلان
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    اختر إن كنت تريد النشر باسم متجرك أو حسابك الشخصي
                  </p>
                </div>
              </div>

              <div className="p-5">
                <label className={labelClass}>
                  اختر المتجر
                </label>

                <select
                  value={selectedStoreId}
                  onChange={(event) => handleStoreChange(event.target.value)}
                  className={inputClass}
                >
                  <option value="">إعلان شخصي - بدون متجر</option>
                  {stores.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                    </option>
                  ))}
                </select>

                {selectedStoreId && (
                  <div className="mt-4 rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/90 to-white p-4 sm:p-5">
                    {quotaLoading ? (
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <RefreshCw size={16} className="animate-spin" />
                        جارٍ التحقق من رصيد المتجر...
                      </div>
                    ) : storeQuota?.active ? (
                      <>
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-black text-emerald-800">
                            رصيد المتجر
                          </p>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-700">
                            اشتراك فعّال
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-3">
                          <div className="rounded-lg bg-white/80 p-3">
                            <p className="text-xs font-bold text-slate-500">
                              الإعلانات العادية
                            </p>
                            <p className="mt-1 text-base font-black text-slate-800">
                              {storeQuota.remaining}
                              <span className="mx-1 text-xs font-medium text-slate-400">
                                متبقي من {storeQuota.limit}
                              </span>
                            </p>
                          </div>

                          <div className="rounded-lg bg-white/80 p-3">
                            <p className="text-xs font-bold text-amber-700">
                              الإعلانات المميزة ⭐
                            </p>
                            <p className="mt-1 text-base font-black text-slate-800">
                              {storeQuota.featuredRemaining}
                              <span className="mx-1 text-xs font-medium text-slate-400">
                                متبقي من {storeQuota.featuredLimit}
                              </span>
                            </p>
                          </div>
                        </div>

                        {storeQuota.endAt && (
                          <p className="mt-3 text-xs text-slate-500">
                            ينتهي الاشتراك بتاريخ:{" "}
                            {new Date(storeQuota.endAt).toLocaleDateString(
                              "ar-SY"
                            )}
                          </p>
                        )}

                        <div className="mt-4 border-t border-emerald-100 pt-4">
                          <p className="mb-3 text-xs font-bold text-slate-600">
                            اختر نوع الإعلان:
                          </p>

                          <div className="flex flex-wrap items-center gap-2">
                            {storeQuota.remaining > 0 && (
                              <button
                                type="button"
                                onClick={() => setRequestedFeatured(false)}
                                aria-pressed={!requestedFeatured}
                                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                                  !requestedFeatured
                                    ? "border-emerald-400 bg-emerald-50 text-emerald-800 shadow-sm"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:bg-emerald-50/50"
                                }`}
                              >
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                                    !requestedFeatured
                                      ? "border-emerald-600 bg-emerald-600 text-white"
                                      : "border-slate-300 bg-white"
                                  }`}
                                >
                                  {!requestedFeatured && (
                                    <CheckCircle2 size={11} strokeWidth={3} />
                                  )}
                                </span>
                                إعلان عادي
                              </button>
                            )}

                            {storeQuota.featuredRemaining > 0 && (
                              <button
                                type="button"
                                onClick={() => setRequestedFeatured(true)}
                                aria-pressed={requestedFeatured}
                                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                                  requestedFeatured
                                    ? "border-amber-400 bg-amber-50 text-amber-800 shadow-sm"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-amber-200 hover:bg-amber-50/50"
                                }`}
                              >
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                                    requestedFeatured
                                      ? "border-amber-500 bg-amber-500 text-brand-dark"
                                      : "border-slate-300 bg-white"
                                  }`}
                                >
                                  {requestedFeatured && (
                                    <CheckCircle2 size={11} strokeWidth={3} />
                                  )}
                                </span>
                                <Star
                                  size={13}
                                  className={
                                    requestedFeatured
                                      ? "fill-amber-500 text-amber-500"
                                      : "text-amber-500"
                                  }
                                />
                                إعلان مميز
                              </button>
                            )}
                          </div>

                          {storeQuota.remaining <= 0 &&
                            storeQuota.featuredRemaining <= 0 && (
                              <p className="mt-2 text-xs font-bold text-red-600">
                                انتهى رصيد الإعلانات العادية والمميزة.
                              </p>
                            )}

                          <p className="mt-2 text-[11px] text-slate-400">
                            سيتم احتساب الرصيد بعد موافقة الإدارة على الإعلان.
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2 text-sm font-bold text-red-600">
                        <AlertCircle size={17} />
                        لا يوجد اشتراك فعّال لهذا المتجر.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          <section className={sectionClass}>
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 ring-4 ring-blue-50/70">
                <Package size={20} />
              </div>
              <div>
                <h2 className="font-black text-slate-800">
                  تفاصيل الإعلان
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  اكتب معلومات واضحة تساعد المشتري على فهم إعلانك
                </p>
              </div>
            </div>

            <div>
              <label className={labelClass}>
                عنوان الإعلان
                <span className="mr-1 text-red-500">*</span>
              </label>

              <input
                required
                minLength={5}
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: سيارة للبيع بحالة ممتازة"
                className={inputClass}
              />

              <p className="mt-2 text-left text-xs text-slate-400">
                {title.length} / 150
              </p>
            </div>

            <div className="mt-5">
              <label className={labelClass}>
                وصف الإعلان
                <span className="mr-1 text-red-500">*</span>
              </label>

              <textarea
                required
                minLength={10}
                maxLength={10000}
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  listingType === "donation"
                    ? "اكتب تفاصيل الغرض الذي تريد التبرع به..."
                    : "اكتب تفاصيل الإعلان، والمواصفات، والحالة، وأي معلومات مهمة..."
                }
                className={`${inputClass} min-h-36 resize-y leading-7`}
              />

              <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                <span>يفضل كتابة وصف واضح ومفصل.</span>
                <span>{description.length} / 10000</span>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 ring-4 ring-violet-50/70">
                <MapPin size={20} />
              </div>
              <div>
                <h2 className="font-black text-slate-800">
                  التصنيف والموقع
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  حدد القسم والمحافظة والمدينة المناسبة لإعلانك
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>
                  <span className="inline-flex items-center gap-1.5">
                    <Tag size={15} className="text-slate-400" />
                    التصنيف
                  </span>
                  <span className="mr-1 text-red-500">*</span>
                </label>

                <select
                  required
                  value={parentCategoryId}
                  onChange={(e) => {
                    const selectedParentId = e.target.value;
                    setParentCategoryId(selectedParentId);

                    const hasSubcategories = categories.some(
                      (category) =>
                        category.parent_id === Number(selectedParentId)
                    );

                    setCategoryId(
                      selectedParentId && !hasSubcategories
                        ? selectedParentId
                        : ""
                    );
                  }}
                  className={inputClass}
                >
                  <option value="">
                    {"\u0627\u062E\u062A\u0631 \u0627\u0644\u062A\u0635\u0646\u064A\u0641"}
                  </option>
                  {categories
                    .filter((category) => category.parent_id === null)
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name_ar}
                      </option>
                    ))}
                </select>

                {parentCategoryId && subcategories.length > 0 && (
                  <div className="mt-3">
                    <label className={labelClass}>
                      {"\u0627\u0644\u062A\u0635\u0646\u064A\u0641 \u0627\u0644\u0641\u0631\u0639\u064A"}
                      <span className="mr-1 text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">
                        {"\u0627\u062E\u062A\u0631 \u0627\u0644\u062A\u0635\u0646\u064A\u0641 \u0627\u0644\u0641\u0631\u0639\u064A"}
                      </option>
                      {subcategories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name_ar}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className={labelClass}>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={15} className="text-slate-400" />
                    المحافظة
                  </span>
                  <span className="mr-1 text-red-500">*</span>
                </label>

                <select
                  required
                  value={governorateId}
                  onChange={(e) => handleGovernorateChange(e.target.value)}
                  className={inputClass}
                >
                  <option value="">اختر المحافظة</option>
                  {governorates.map((governorate) => (
                    <option key={governorate.id} value={governorate.id}>
                      {governorate.name_ar}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={15} className="text-slate-400" />
                    المدينة
                  </span>
                  <span className="mr-1 text-red-500">*</span>
                </label>

                <select
                  required
                  value={cityId}
                  onChange={(e) => setCityId(e.target.value)}
                  disabled={!governorateId}
                  className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <option value="">
                    {!governorateId
                      ? "اختر المحافظة أولاً"
                      : filteredCities.length > 0
                        ? "اختر المدينة"
                        : "لا توجد مدن متاحة في هذه المحافظة"}
                  </option>

                  {filteredCities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name_ar}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-4 ring-amber-50/70">
                <CircleDollarSign size={21} />
              </div>
              <div>
                <h2 className="font-black text-slate-800">
                  السعر وحالة المنتج
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  أضف السعر وحدد حالة المنتج
                </p>
              </div>
            </div>

            {listingType === "donation" ? (
              <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-4">
                <div className="flex items-center gap-2 font-black text-rose-700">
                  <span className="text-xl">❤️</span>
                  هذا الغرض للتبرع مجاناً
                </div>
                <p className="mt-2 text-sm leading-6 text-rose-600">
                  لن يُطلب من المستفيد دفع أي مبلغ مقابل هذا الغرض.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    السعر
                    <span className="mr-1 text-xs font-normal text-slate-400">
                      (اختياري)
                    </span>
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="أدخل السعر"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    العملة
                  </label>

                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className={inputClass}
                  >
                    <option value="USD">دولار أمريكي</option>
                    <option value="SYP">ليرة سورية</option>
                  </select>
                </div>
              </div>
            )}

            <div className="mt-5">
              <label className={labelClass}>
                حالة المنتج
              </label>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setCondition("new")}
                  className={`rounded-xl border px-4 py-3.5 text-sm font-bold transition ${
                    condition === "new"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/10"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                  }`}
                >
                  <span className="flex items-center justify-center gap-2">
                    {condition === "new" && <CheckCircle2 size={17} />}
                    جديد
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setCondition("used")}
                  className={`rounded-xl border px-4 py-3.5 text-sm font-bold transition ${
                    condition === "used"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/10"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                  }`}
                >
                  <span className="flex items-center justify-center gap-2">
                    {condition === "used" && <CheckCircle2 size={17} />}
                    مستعمل
                  </span>
                </button>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 ring-4 ring-sky-50/70">
                  <ImagePlus size={21} />
                </div>
                <div>
                  <h2 className="font-black text-slate-800">
                    صور الإعلان
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    الصور الواضحة تزيد اهتمام المشترين
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-500">
                {images.length} / 3
              </span>
            </div>

            {images.length < 3 && (
              <label className="group flex cursor-pointer flex-col items-center justify-center rounded-[1.75rem] border-2 border-dashed border-emerald-200 bg-gradient-to-b from-emerald-50/60 to-white px-5 py-10 text-center transition duration-200 hover:border-emerald-500 hover:bg-emerald-50">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-emerald-600 shadow-sm transition group-hover:scale-105">
                  <UploadCloud size={27} />
                </div>

                <span className="mt-4 text-sm font-black text-slate-700 transition group-hover:text-emerald-700">
                  اضغط هنا لاختيار الصور
                </span>

                <span className="mt-2 text-xs text-slate-400">
                  JPG أو PNG أو WEBP
                </span>

                <span className="mt-1 text-xs text-slate-400">
                  الحد الأقصى 5 ميغابايت للصورة
                </span>

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleImages}
                  className="hidden"
                />
              </label>
            )}

            {images.length > 0 && (
              <div className="mt-4 grid grid-cols-3 gap-3">
                {images.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="h-28 w-full object-cover transition duration-300 group-hover:scale-105 sm:h-36"
                    />

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent px-2 pb-2 pt-5">
                      <p className="truncate text-[10px] font-medium text-white">
                        {file.name}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-red-600 shadow-sm transition hover:bg-red-600 hover:text-white"
                      aria-label="حذف الصورة"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-3 text-xs leading-6 text-slate-400">
              يمكنك إضافة 3 صور كحد أقصى. تأكد أن الصور واضحة وتعبر عن المنتج
              أو الغرض المعروض.
            </p>
          </section>

          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm leading-6 text-red-700">
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm leading-6 text-emerald-700">
              <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-black">{success}</p>
                <p className="mt-1 text-xs text-emerald-600">
                  سيتم تحويلك تلقائياً بعد قليل...
                </p>
              </div>
            </div>
          )}

          <div className="rounded-[1.75rem] border border-white bg-white p-4 shadow-[0_14px_40px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60 sm:p-6">
            <button
              type="submit"
              disabled={
                saving ||
                quotaLoading ||
                !governorateId ||
                !cityId ||
                (!!selectedStoreId &&
                  (!storeQuota?.active || selectedQuotaRemaining <= 0))
              }
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-emerald-800 via-emerald-700 to-emerald-500 px-5 py-4 text-base font-black text-white shadow-[0_12px_28px_rgba(5,150,105,0.25)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(5,150,105,0.3)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
            >
              {saving ? (
                <>
                  <RefreshCw size={19} className="animate-spin" />
                  {waitingForNetwork ? "بانتظار عودة الاتصال..." : "جارٍ إرسال الإعلان..."}
                </>
              ) : (
                <>
                  <CheckCircle2 size={19} />
                  {listingType === "donation"
                    ? "إرسال التبرع للمراجعة"
                    : "إرسال الإعلان للمراجعة"}
                </>
              )}
            </button>

            <p className="mt-3 text-center text-xs leading-6 text-slate-400">
              سيتم مراجعة الإعلان من الإدارة قبل ظهوره للزوار.
            </p>
          </div>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          شكراً لاستخدامك Sooq.sy ❤️
        </p>
      </div>
    </main>
  );
}

