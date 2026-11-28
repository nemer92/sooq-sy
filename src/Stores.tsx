import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ChevronDown, X, Store as StoreIcon, MapPin, ArrowRight, RefreshCw } from "lucide-react";
import { supabase } from "./lib/supabase";

type Store = {
  id: string;
  name: string;
  business_type: string;
  description: string | null;
  governorate: string;
  city: string;
  logo_url: string | null;
  cover_url: string | null;
};

export default function Stores() {
  const navigate = useNavigate();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [city, setCity] = useState("");

  useEffect(() => {
    let active = true;
    async function loadStores() {
      setLoading(true);
      const { data, error } = await supabase
        .from("stores")
        .select("id,name,business_type,description,governorate,city,logo_url,cover_url")
        .eq("status", "active")
        .order("created_at", { ascending: false });
      if (error) console.error("تعذر تحميل المتاجر:", error);
      if (active) {
        setStores((data ?? []) as Store[]);
        setLoading(false);
      }
    }
    loadStores();
    return () => { active = false; };
  }, []);

  const governorates = useMemo(() => [...new Set(stores.map(s => s.governorate).filter(Boolean))].sort(), [stores]);
  const cities = useMemo(() => [...new Set(stores.filter(s => !governorate || s.governorate === governorate).map(s => s.city).filter(Boolean))].sort(), [stores, governorate]);
  const filtered = useMemo(() => stores.filter(store => {
    const q = search.trim().toLowerCase();
    return (!q || `${store.name} ${store.business_type} ${store.description ?? ""}`.toLowerCase().includes(q))
      && (!governorate || store.governorate === governorate)
      && (!city || store.city === city);
  }), [stores, search, governorate, city]);

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <button onClick={() => navigate(-1)} className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-emerald-700"><ArrowRight size={17}/> رجوع</button>
            <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">دليل المتاجر</h1>
            <p className="mt-1 text-sm text-slate-500">تصفح المتاجر والمنتجات المنشورة فيها</p>
          </div>
          <StoreIcon className="text-emerald-600" size={34}/>
        </div>

        <div className="mb-6 space-y-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="flex h-12 min-w-0 flex-1 items-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/80 shadow-sm transition-all focus-within:border-emerald-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-50">
              <Search size={19} className="mr-4 shrink-0 text-emerald-600" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                placeholder="ابحث عن متجر أو نشاط..."
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mx-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  مسح
                </button>
              )}
            </div>

            <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm md:w-[390px] md:shrink-0">
              <div className="relative min-w-0 flex-1">
                <select
                  value={governorate}
                  onChange={e => {
                    setGovernorate(e.target.value);
                    setCity("");
                  }}
                  className="h-11 w-full appearance-none rounded-xl border border-transparent bg-slate-50 px-3 pl-9 text-xs font-semibold text-slate-700 outline-none transition-all hover:bg-emerald-50/60 focus:border-emerald-300 focus:bg-white focus:ring-2 focus:ring-emerald-500/10"
                >
                  <option value="">كل المحافظات</option>
                  {governorates.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>

              <div className="relative min-w-0 flex-1">
                <select
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  className="h-11 w-full appearance-none rounded-xl border border-transparent bg-slate-50 px-3 pl-9 text-xs font-semibold text-slate-700 outline-none transition-all hover:bg-emerald-50/60 focus:border-emerald-300 focus:bg-white focus:ring-2 focus:ring-emerald-500/10"
                >
                  <option value="">كل المدن</option>
                  {cities.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>

              {(search || governorate || city) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setGovernorate("");
                    setCity("");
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
        </div>

        {loading ? <div className="flex items-center justify-center gap-2 py-20 text-slate-500"><RefreshCw className="animate-spin" size={18}/> جارٍ تحميل المتاجر...</div>
          : filtered.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center text-slate-500">لا توجد متاجر مطابقة للبحث حالياً</div>
          : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map(store => <button key={store.id} onClick={() => navigate(`/store/${store.id}`)} className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-right shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="h-32 bg-gradient-to-l from-emerald-100 to-slate-100" style={store.cover_url ? { backgroundImage: `url(${store.cover_url})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}/>
                <div className="px-4 pb-4">
                  <div className="-mt-9 mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-white shadow">
                    {store.logo_url ? <img src={store.logo_url} alt={store.name} className="h-full w-full object-cover"/> : <StoreIcon size={28} className="text-emerald-600"/>}
                  </div>
                  <h2 className="text-lg font-black text-slate-900">{store.name}</h2>
                  <p className="mt-1 text-sm font-semibold text-emerald-700">{store.business_type}</p>
                  {store.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{store.description}</p>}
                  <p className="mt-3 flex items-center gap-1 text-xs text-slate-500"><MapPin size={14}/>{[store.governorate, store.city].filter(Boolean).join(" - ")}</p>
                  <span className="mt-4 inline-flex rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">زيارة المتجر</span>
                </div>
              </button>)}
            </div>}
      </div>
    </main>
  );
}


