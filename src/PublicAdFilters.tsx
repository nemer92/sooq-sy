import { useEffect, useState } from "react";
import { Search, ChevronDown, X } from "lucide-react";
import { supabase } from "./lib/supabase";

type City = {
  id: number;
  name_ar: string;
  governorate_id: number;
};

type Governorate = {
  id: number;
  name_ar: string;
};

type FilterableAd = {
  title: string;
  description: string;
  city_id: number | null;
};

type Props<T extends FilterableAd> = {
  ads: T[];
  onFilteredAds: (ads: T[]) => void;
};

export default function PublicAdFilters<T extends FilterableAd>({
  ads,
  onFilteredAds,
}: Props<T>) {
  const [cities, setCities] = useState<City[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGovernorate, setSelectedGovernorate] = useState("");
  const [selectedCity, setSelectedCity] = useState("");

  useEffect(() => {
    async function loadLocations() {
      const [governoratesResult, citiesResult] = await Promise.all([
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
      ]);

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
    }

    void loadLocations();
  }, []);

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

      return matchesSearch && matchesCity;
    });

    onFilteredAds(filtered);
  }, [
    ads,
    cities,
    searchQuery,
    selectedGovernorate,
    selectedCity,
    onFilteredAds,
  ]);

  function clearFilters() {
    setSearchQuery("");
    setSelectedGovernorate("");
    setSelectedCity("");
  }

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
              onClick={clearFilters}
              title="مسح البحث والفلاتر"
              aria-label="مسح البحث والفلاتر"
              className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500 transition-all hover:bg-rose-100 active:scale-95"
            >
              <X size={17} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

