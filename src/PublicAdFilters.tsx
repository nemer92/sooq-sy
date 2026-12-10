import { useEffect, useState } from "react";
import { Search, ChevronDown, X, SlidersHorizontal } from "lucide-react";
import { supabase } from "./lib/supabase";
import { sortAds, type AdSortOption, type SortableAd } from "./lib/adSorting";

type City = {
  id: number;
  name_ar: string;
  governorate_id: number;
  latitude: number | null;
  longitude: number | null;
};

type Governorate = {
  id: number;
  name_ar: string;
};

type FilterableAd = SortableAd & {
  title: string;
  description: string;
  condition?: "new" | "used" | null;
};

type Props<T extends FilterableAd> = {
  ads: T[];
  onFilteredAds: (ads: T[]) => void;
  allowPriceSort?: boolean;
  allowConditionFilter?: boolean;
};

export default function PublicAdFilters<T extends FilterableAd>({
  ads,
  onFilteredAds,
  allowPriceSort = true,
  allowConditionFilter = true,
}: Props<T>) {
  const [cities, setCities] = useState<City[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGovernorate, setSelectedGovernorate] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [sortOption, setSortOption] = useState<AdSortOption>("newest");
  const [selectedConditions, setSelectedConditions] = useState<
    ("new" | "used")[]
  >(() => {
    try {
      const saved = sessionStorage.getItem("sooq_selected_conditions");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed.every(
            (item): item is "new" | "used" =>
              item === "new" || item === "used"
          )
        ) return parsed;
      }
    } catch (error) {
      console.error("Condition restore failed:", error);
    }
    return ["new", "used"];
  });
  const [userCityId, setUserCityId] = useState<number | null>(null);
  const [exchangeRate, setExchangeRate] = useState(0);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const userHasCoordinates = cities.some(
    (city) =>
      city.id === userCityId &&
      city.latitude != null &&
      city.longitude != null
  );

  useEffect(() => {
    let active = true;

    async function loadLocationsAndRate() {
      const [governoratesResult, citiesResult, settingsResult] =
        await Promise.all([
          supabase
            .from("governorates")
            .select("id, name_ar")
            .eq("is_active", true)
            .order("name_ar", { ascending: true }),

          supabase
            .from("cities")
            .select("id, name_ar, governorate_id, latitude, longitude")
            .eq("is_active", true)
            .order("name_ar", { ascending: true }),

          supabase
            .from("site_settings")
            .select("usd_syp_rate")
            .limit(1)
            .maybeSingle(),
        ]);

      if (!active) return;

      if (governoratesResult.error) {
        console.error("خطأ تحميل المحافظات:", governoratesResult.error);
      } else {
        setGovernorates((governoratesResult.data ?? []) as Governorate[]);
      }

      if (citiesResult.error) {
        console.error("خطأ تحميل المدن:", citiesResult.error);
      } else {
        setCities((citiesResult.data ?? []) as City[]);
      }

      if (settingsResult.error) {
        console.error("خطأ تحميل سعر الصرف:", settingsResult.error);
      } else {
        setExchangeRate(Number(settingsResult.data?.usd_syp_rate) || 0);
      }
    }

    void loadLocationsAndRate();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let requestNumber = 0;

    const loadUserCity = async (userId: string | null) => {
      const currentRequest = ++requestNumber;

      if (!userId) {
        if (active) {
          setIsLoggedIn(false);
          setUserCityId(null);
        }
        return;
      }

      if (active) setIsLoggedIn(true);

      const { data, error } = await supabase
        .from("profiles")
        .select("city_id")
        .eq("id", userId)
        .maybeSingle();

      if (!active || currentRequest !== requestNumber) return;

      if (error) {
        console.error("خطأ تحميل مدينة المستخدم:", error);
        setUserCityId(null);
        return;
      }

      setUserCityId(
        data?.city_id == null ? null : Number(data.city_id)
      );
    };

    const loadCurrentSession = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      if (error) {
        console.error("خطأ قراءة جلسة المستخدم:", error);
        setIsLoggedIn(false);
        setUserCityId(null);
        return;
      }

      void loadUserCity(data.session?.user?.id ?? null);
    };

    void loadCurrentSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (active) {
          void loadUserCity(session?.user?.id ?? null);
        }
      }, 0);
    });

    return () => {
      active = false;
      requestNumber++;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!allowPriceSort && (sortOption === "price_low" || sortOption === "price_high")) {
      setSortOption("newest");
    }
  }, [allowPriceSort, sortOption]);

  function toggleCondition(condition: "new" | "used") {
    let updated: ("new" | "used")[];

    if (selectedConditions.includes(condition)) {
      if (selectedConditions.length === 1) {
        window.alert("يجب اختيار حالة واحدة على الأقل: جديد أو مستعمل.");
        return;
      }
      updated = selectedConditions.filter((item) => item !== condition);
    } else {
      updated = [...selectedConditions, condition];
    }

    setSelectedConditions(updated);
    sessionStorage.setItem(
      "sooq_selected_conditions",
      JSON.stringify(updated)
    );
  }

  useEffect(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = ads.filter((ad) => {
      const matchesSearch =
        !query ||
        (ad.title ?? "").toLowerCase().includes(query) ||
        (ad.description ?? "").toLowerCase().includes(query);

      const city = cities.find(
        (item) => item.id === Number(ad.city_id)
      );

      const matchesCity =
        selectedCity !== ""
          ? String(ad.city_id) === selectedCity
          : selectedGovernorate === "" ||
            String(city?.governorate_id ?? "") === selectedGovernorate;

      const matchesCondition =
        !allowConditionFilter ||
        selectedConditions.includes(ad.condition as "new" | "used");

      return matchesSearch && matchesCity && matchesCondition;
    });

    const sorted = sortAds(
      filtered,
      sortOption,
      cities,
      userCityId,
      exchangeRate
    );

    onFilteredAds(sorted);
  }, [
    ads,
    cities,
    searchQuery,
    selectedGovernorate,
    selectedCity,
    sortOption,
    userCityId,
    exchangeRate,
    onFilteredAds,
    selectedConditions,
    allowConditionFilter,
  ]);

  function clearFilters() {
    setSearchQuery("");
    setSelectedGovernorate("");
    setSelectedCity("");
    setSortOption("newest");

    if (allowConditionFilter) {
      setSelectedConditions(["new", "used"]);
      sessionStorage.setItem(
        "sooq_selected_conditions",
        JSON.stringify(["new", "used"])
      );
    }
  }

  const hasActiveFilters =
    searchQuery !== "" ||
    selectedGovernorate !== "" ||
    selectedCity !== "" ||
    sortOption !== "newest" ||
    (allowConditionFilter &&
      (selectedConditions.length !== 2 ||
        !selectedConditions.includes("new") ||
        !selectedConditions.includes("used")));

  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="flex h-12 min-w-0 flex-1 items-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/80 shadow-sm transition-all focus-within:border-emerald-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-50">
          <Search size={19} className="mr-4 shrink-0 text-emerald-600" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            placeholder="شو عم تدور عليه؟ ابحث عن أي شيء..."
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mx-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              مسح
            </button>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm md:w-[390px] md:shrink-0">
          <div className="relative min-w-0 flex-1">
            <select
              value={selectedGovernorate}
              onChange={(e) => {
                setSelectedGovernorate(e.target.value);
                setSelectedCity("");
              }}
              className="h-11 w-full appearance-none rounded-xl border border-transparent bg-slate-50 px-3 pl-9 text-xs font-semibold text-slate-700 outline-none transition-all hover:bg-emerald-50/60 focus:border-emerald-300 focus:bg-white focus:ring-2 focus:ring-emerald-500/10"
            >
              <option value="">كل المحافظات</option>
              {governorates.map((governorate) => (
                <option key={governorate.id} value={String(governorate.id)}>
                  {governorate.name_ar}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="relative min-w-0 flex-1">
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="h-11 w-full appearance-none rounded-xl border border-transparent bg-slate-50 px-3 pl-9 text-xs font-semibold text-slate-700 outline-none transition-all hover:bg-emerald-50/60 focus:border-emerald-300 focus:bg-white focus:ring-2 focus:ring-emerald-500/10"
            >
              <option value="">كل المدن</option>
              {cities
                .filter(
                  (city) =>
                    selectedGovernorate === "" ||
                    String(city.governorate_id) === selectedGovernorate
                )
                .map((city) => (
                  <option key={city.id} value={String(city.id)}>
                    {city.name_ar}
                  </option>
                ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>

          {(searchQuery || selectedGovernorate || selectedCity) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedGovernorate("");
                setSelectedCity("");
              }}
              title="مسح البحث والفلاتر"
              aria-label="مسح البحث والفلاتر"
              className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500 transition-all hover:bg-rose-100 active:scale-95"
            >
              <X size={17} />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold text-slate-700">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={17} className="text-emerald-600" />
            <span>ترتيب النتائج</span>
          </div>

          {allowConditionFilter && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">الحالة:</span>

              <button
                type="button"
                onClick={() => toggleCondition("new")}
                aria-pressed={selectedConditions.includes("new")}
                className={selectedConditions.includes("new") ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 transition" : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-500 transition"}
              >
                جديد
              </button>

              <button
                type="button"
                onClick={() => toggleCondition("used")}
                aria-pressed={selectedConditions.includes("used")}
                className={selectedConditions.includes("used") ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 transition" : "rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-500 transition"}
              >
                مستعمل
              </button>
            </div>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <select
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value as AdSortOption)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-100 sm:min-w-[190px]"
            aria-label="ترتيب الإعلانات"
          >
            <option value="newest">الأحدث أولاً</option>
            {isLoggedIn && (
              <option value="nearby" disabled={!userHasCoordinates}>
                بالقرب مني{!userHasCoordinates ? " (حدد مدينتك)" : ""}
              </option>
            )}
            {allowPriceSort && (
              <>
                <option value="price_low">الأقل سعراً</option>
                <option value="price_high">الأعلى سعراً</option>
              </>
            )}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-11 shrink-0 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
            >
              مسح الكل
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
