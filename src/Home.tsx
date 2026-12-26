import { useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import { sortAds, type AdSortOption } from "./lib/adSorting";
import { loadAdsCached, subscribeToAdsUpdates, invalidateAdsCache } from "./lib/adCache";
import { useNavigate } from "react-router-dom";
import { Share } from "@capacitor/share";
import { Capacitor } from "@capacitor/core";
import {
  Search,
  MapPin,
  UserRound,
  Plus,
  Menu,
  Car,
  Smartphone,
  Home as HomeIcon,
  BriefcaseBusiness,
  Sofa,
  Shirt,
  Wrench,
  PawPrint,
  GraduationCap,
  Baby,
  Dumbbell,
  Utensils,
  Plane,
  Wheat,
  Watch,
  Camera,
  Truck,
  Building2,
  Leaf,
  Music,
  Gamepad2,
  Sparkles,
  Stethoscope,
  Package,
  LogOut,
  Gift,
   Share2,
    Heart,
    Star,
    Trash2,
  Bell,
  SlidersHorizontal,
  ChevronDown,
  X,
  Headset,
  Store as StoreIcon
} from "lucide-react";

type Category = {
  id: number;
  name_ar: string;
  icon: string | null;
  parent_id: number | null;
  sort_order: number;
  is_active: boolean;
};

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
const categoryIconMap = {
  "سيارات ومركبات": Car,
  "عقارات": HomeIcon,
  "إلكترونيات": Smartphone,
  "موبايلات وأجهزة لوحية": Smartphone,
  "أثاث ومفروشات": Sofa,
  "أجهزة منزلية": Wrench,
  "ملابس وأزياء": Shirt,
  "وظائف": BriefcaseBusiness,
  "خدمات ومهن": Wrench,
  "حيوانات": PawPrint,
  "معدات وأدوات": Wrench,
  "دراجات": Car,
  "أراضٍ ومزارع": HomeIcon,
  "التجميل والعناية الشخصية": Sparkles,
  "مستلزمات طبية": Stethoscope,
  "متفرقات": Package,
};

const normalizeCategoryName = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim()
    .toLowerCase();

const getCategoryIcon = (categoryName: string) => {
  const name = normalizeCategoryName(categoryName);
  const rules = [
    { keywords: ["طبي", "صيدليه", "ادويه", "مستلزمات طبيه", "معدات طبيه"], icon: Stethoscope },
    { keywords: ["تجميل", "عنايه", "مكياج", "بشره", "شعر", "عطور"], icon: Sparkles },
    { keywords: ["سيارات", "مركبات", "دراجات", "شاحنات", "قطع غيار"], icon: Car },
    { keywords: ["عقارات", "شقق", "منازل", "اراضي", "محلات"], icon: HomeIcon },
    { keywords: ["الكترونيات", "موبايل", "جوال", "كمبيوتر", "لابتوب", "حاسوب", "تلفزيون"], icon: Smartphone },
    { keywords: ["اثاث", "مفروشات", "ديكور", "مطبخ"], icon: Sofa },
    { keywords: ["ملابس", "ازياء", "احذيه", "حقائب"], icon: Shirt },
    { keywords: ["وظائف", "توظيف", "عمل"], icon: BriefcaseBusiness },
    { keywords: ["حيوانات", "طيور", "قطط", "كلاب"], icon: PawPrint },
    { keywords: ["تعليم", "كتب", "قرطاسيه", "مدارس", "جامعات", "دورات"], icon: GraduationCap },
    { keywords: ["اطفال", "طفل", "رضع", "مواليد"], icon: Baby },
    { keywords: ["رياضه", "لياقه", "تمارين"], icon: Dumbbell },
    { keywords: ["طعام", "اغذيه", "مطاعم", "مأكولات", "حلويات", "مشروبات", "قهوه"], icon: Utensils },
    { keywords: ["سياحه", "سفر", "رحلات", "فنادق"], icon: Plane },
    { keywords: ["زراعه", "زراعي", "محاصيل", "بذور", "اسمده", "مزارع"], icon: Wheat },
    { keywords: ["ساعات", "اكسسوارات", "مجوهرات"], icon: Watch },
    { keywords: ["تصوير", "كاميرات"], icon: Camera },
    { keywords: ["نقل", "شحن", "توصيل"], icon: Truck },
    { keywords: ["بناء", "مقاولات", "مواد بناء"], icon: Building2 },
    { keywords: ["حدائق", "نباتات", "زهور"], icon: Leaf },
    { keywords: ["موسيقي", "الات موسيقيه"], icon: Music },
    { keywords: ["العاب", "العاب الكترونيه"], icon: Gamepad2 },
    { keywords: ["خدمات", "صيانه", "اصلاح", "تنظيف", "معدات", "ادوات"], icon: Wrench }
  ];
  const matchedRule = rules.find(rule =>
    rule.keywords.some(keyword => name.includes(normalizeCategoryName(keyword)))
  );
  return matchedRule?.icon ?? categoryIconMap[categoryName as keyof typeof categoryIconMap] ?? Package;
};
type StorePreview = {
  id: string; name: string; business_type: string; description: string | null;
  governorate: string; city: string; logo_url: string | null; cover_url: string | null;
};

type Ad = {
  id: string;
  category_id: number;
  city_id: number | null;
  title: string;
  description: string;
  price: number | null;
  currency: string;
  listing_type: "sale" | "donation";
  condition: string;
  city_name: string;
  category_name: string;
  created_at: string;
  images: string[];
  is_featured?: boolean;
};

export default function Home() {
 const navigate = useNavigate();

const [categories, setCategories] = useState<Category[]>([]);
const [cities, setCities] = useState<City[]>([]);
const [governorates, setGovernorates] = useState<Governorate[]>([]);
const [selectedGovernorate, setSelectedGovernorate] = useState("");
const [, setCitiesLoading] = useState(true);
const [ads, setAds] = useState<Ad[]>([]);
const [featuredAds, setFeaturedAds] = useState<Ad[]>([]);
const [activeHeroSlide, setActiveHeroSlide] = useState(0);
const [heroDragX, setHeroDragX] = useState(0);
const [isHeroDragging, setIsHeroDragging] = useState(false);
const [isHeroResetting, setIsHeroResetting] = useState(false);
const heroPointerStartX = useRef<number | null>(null);
const heroDidSwipe = useRef(false);
const [isHeroPaused, setIsHeroPaused] = useState(false);

const [featuredStores, setFeaturedStores] = useState<StorePreview[]>([]);
const [featuredStoresLoading, setFeaturedStoresLoading] = useState(true);
const [featuredAdsLoading, setFeaturedAdsLoading] = useState(true);
const [donations, setDonations] = useState<Ad[]>([]);
const [donationsLoading, setDonationsLoading] = useState(true);
const [favoriteAdIds, setFavoriteAdIds] = useState<string[]>([]);
const [notifications, setNotifications] = useState<any[]>([]);
const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
const [showNotifications, setShowNotifications] = useState(false);
const [isClosingNotifications, setIsClosingNotifications] = useState(false);

const closeNotifications = () => {
  setIsClosingNotifications(true);
  window.setTimeout(() => {
    setShowNotifications(false);
    setIsClosingNotifications(false);
  }, 220);
};

const toggleNotifications = () => {
  if (showNotifications) {
    closeNotifications();
  } else {
    setIsClosingNotifications(false);
    setShowNotifications(true);
  }
};

const [hasUnreadSupport, setHasUnreadSupport] = useState(false);
const [deleteTarget, setDeleteTarget] = useState<{
  type: "one" | "all";
  id?: string;
} | null>(null);
const [isDeletingNotification, setIsDeletingNotification] = useState(false);

// فتح خدمة العملاء
const openCustomerSupport = async () => {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    alert("يرجى تسجيل الدخول أولاً للتواصل مع خدمة العملاء.");
    navigate("/auth");
    return;
  }

  navigate("/support");
};

const loadNotifications = async (userId: string) => {
  const { data, error } = await supabase
    .from("user_notifications")
    .select(`
      id,
      notification_id,
      read_at,
      created_at,
      notifications (
        title,
        body,
        link
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(5);

  if (error) {
    console.error("Error loading notifications:", error);
    return;
  }

  setNotifications(data || []);
  setUnreadNotificationsCount(
    (data || []).filter((item: any) => !item.read_at).length
  );
};


useEffect(() => {
  let channel: ReturnType<typeof supabase.channel> | null = null;
  let currentUserId: string | null = null;
  let disposed = false;
  let switchQueue = Promise.resolve();

  const subscribeToUser = (userId: string | null) => {
    switchQueue = switchQueue.then(async () => {
      if (disposed || currentUserId === userId) return;

      currentUserId = userId;

      const previousChannel = channel;
      channel = null;

      if (previousChannel) {
        await supabase.removeChannel(previousChannel);
      }

      if (disposed) return;

      if (!userId) {
        setNotifications([]);
        setUnreadNotificationsCount(0);
        return;
      }

      void loadNotifications(userId);

      const newChannel = supabase
        .channel(`home-user-notifications-${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "user_notifications",
            filter: `user_id=eq.${userId}`,
          },
          () => {
            if (!disposed) {
              void loadNotifications(userId);
            }
          }
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR") {
            console.error("Realtime notifications channel error");
          }
        });

      if (disposed) {
        await supabase.removeChannel(newChannel);
        return;
      }

      channel = newChannel;
    });
  };

  void supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error("Error getting session for notifications:", error);
      return;
    }

    subscribeToUser(data.session?.user.id ?? null);
  });

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    subscribeToUser(session?.user.id ?? null);
  });

  return () => {
    disposed = true;
    subscription.unsubscribe();

    if (channel) {
      const currentChannel = channel;
      channel = null;
      void supabase.removeChannel(currentChannel);
    }
  };
}, []);

const confirmDeleteNotification = async () => {
  if (!deleteTarget || isDeletingNotification) return;

  setIsDeletingNotification(true);

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    if (!session?.user) {
      alert("يرجى تسجيل الدخول أولاً.");
      return;
    }

    const userId = session.user.id;

    if (deleteTarget.type === "one") {
      const { data, error } = await supabase
        .from("user_notifications")
        .delete()
        .eq("id", deleteTarget.id)
        .eq("user_id", userId)
        .select("id");

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error(
          "لم يُحذف أي صف. تحقق من ملكية الإشعار وسياسة DELETE في Supabase."
        );
      }

      const updated = notifications.filter(
        (item: any) => item.id !== deleteTarget.id
      );

      setNotifications(updated);
      setUnreadNotificationsCount(
        updated.filter((item: any) => !item.read_at).length
      );
    } else if (deleteTarget.type === "all") {
      const { data, error } = await supabase
        .from("user_notifications")
        .delete()
        .eq("user_id", userId)
        .select("id");

      if (error) throw error;


setNotifications((current: any[]) =>
  current.filter(
    (item: any) => !data?.some((deleted: any) => deleted.id === item.id)
  )
);

const deletedIds = new Set(
  (data || []).map((item: any) => item.id)
);

setUnreadNotificationsCount(
  notifications.filter(
    (item: any) => !item.read_at && !deletedIds.has(item.id)
  ).length
);


      if (!data || data.length === 0) {
        throw new Error(
          "لم يُحذف أي صف. تحقق من سياسة DELETE في Supabase."
        );
      }
    }

    setDeleteTarget(null);
  } catch (error: any) {
    console.error("Error deleting notification:", error);
    alert(`تعذر حذف الإشعار: ${error?.message || "خطأ غير معروف"}`);
  } finally {
    setIsDeletingNotification(false);
  }
};




const markNotificationAsRead = async (notificationId: string) => {
  const { error } = await supabase
    .from("user_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId);

  if (error) {
    console.error("Error marking notification as read:", error);
    return;
  }

  setNotifications((prev) =>
    prev.map((item) =>
      item.id === notificationId && !item.read_at
        ? { ...item, read_at: new Date().toISOString() }
        : item
    )
  );

  setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
};
async function toggleFavorite(adId: string) {
  try {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      alert("سجّل الدخول أولاً لاستخدام المفضلة");
      return;
    }

    if (favoriteAdIds.includes(adId)) {
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("user_id", user.id)
        .eq("ad_id", adId);

      if (error) throw error;

      setFavoriteAdIds((prev) => prev.filter((id) => id !== adId));
    } else {
      const { error } = await supabase
        .from("favorites")
        .insert({ user_id: user.id, ad_id: adId });

      if (error) throw error;

      setFavoriteAdIds((prev) => [...prev, adId]);
    }
  invalidateAdsCache(`favorites:${user.id}`);
  } catch (error) {
    console.error("خطأ في المفضلة:", error);
    alert("تعذر تحديث المفضلة");
  }
}
const [adsLoading, setAdsLoading] = useState(true);
const [, setCategoriesLoading] = useState(true);
const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
const [selectedSubCategory, setSelectedSubCategory] = useState<number | null>(null);
const [searchQuery, setSearchQuery] = useState("");
const [selectedCity, setSelectedCity] = useState("");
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
      ) {
        return parsed;
      }
    }
  } catch (error) {
    console.error("خطأ باستعادة فلتر الحالة:", error);
  }

  return ["new", "used"];
});

const toggleCondition = (condition: "new" | "used") => {
  let updatedConditions: ("new" | "used")[];

  if (selectedConditions.includes(condition)) {
    if (selectedConditions.length === 1) {
      window.alert("يجب اختيار حالة واحدة على الأقل: جديد أو مستعمل.");
      return;
    }

    updatedConditions = selectedConditions.filter(
      (item) => item !== condition
    );
  } else {
    updatedConditions = [...selectedConditions, condition];
  }

  setSelectedConditions(updatedConditions);

  sessionStorage.setItem(
    "sooq_selected_conditions",
    JSON.stringify(updatedConditions)
  );
};
const [siteName, setSiteName] = useState("Sooq.Sy");
const [heroImageUrl, setHeroImageUrl] = useState(() => {
  try {
    return localStorage.getItem("sooq_hero_image_url") || "";
  } catch {
    return "";
  }
});
const [contactEmail, setContactEmail] = useState("");
const [contactPhone, setContactPhone] = useState("");
const [allowNewAds, setAllowNewAds] = useState(true);
const [, setSubscriptionsEnabled] = useState(false);
const [homeSort, setHomeSort] = useState<AdSortOption>("newest");
const [userCityId, setUserCityId] = useState<number | null>(null);
const [exchangeRate, setExchangeRate] = useState(0);
const [isLoggedIn, setIsLoggedIn] = useState(false);
const [messageNotification, setMessageNotification] = useState<{
  conversationId: string;
  senderName: string;
  message: string;
} | null>(null);

useEffect(() => {
  let active = true;
  let channel: ReturnType<typeof supabase.channel> | null = null;

  const checkUnreadSupport = async () => {

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        console.error("SUPPORT AUTH ERROR:", authError);
        return;
      }

      if (!user || !active) {
        if (active) setHasUnreadSupport(false);
        return;
      }

      const { data: conversation, error: conversationError } =
        await supabase
          .from("support_conversations")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

      if (conversationError) {
        console.error("SUPPORT CONVERSATION ERROR:", conversationError);
        return;
      }

      if (!conversation || !active) {
        if (active) setHasUnreadSupport(false);
        return;
      }

      const { count, error: messagesError } = await supabase
        .from("support_messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", conversation.id)
        .neq("sender_id", user.id)
        .eq("is_read", false);

      console.log("SUPPORT UNREAD:", {
        userId: user.id,
        conversationId: conversation.id,
        count,
        error: messagesError,
      });

      if (messagesError) {
        console.error("SUPPORT MESSAGES ERROR:", messagesError);
        return;
      }

      if (active) {
        setHasUnreadSupport((count ?? 0) > 0);
      }

      if (!channel) {
        channel = supabase
          .channel(`home-support-${user.id}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "support_messages",
              filter: `conversation_id=eq.${conversation.id}`,
            },
            () => {
              void checkUnreadSupport();
            }
          )
          .subscribe((status) => {
            console.log("SUPPORT REALTIME STATUS:", status);
          });
      }
    } catch (error) {
      console.error("SUPPORT CHECK ERROR:", error);
    }
  };
  console.log("SUPPORT CHECK STARTED");

  void checkUnreadSupport();

  return () => {
    active = false;

    if (channel) {
      void supabase.removeChannel(channel);
    }
  };
}, []);



useEffect(() => {
  let lastSeenInterval: ReturnType<typeof setInterval> | null = null;


  const updateLastSeen = async () => {
    const { data: sessionData } = await supabase.auth.getSession();

    console.log("مستخدم آخر ظهور:", sessionData.session?.user?.id);

    const { data, error } = await supabase.rpc("update_my_last_seen");

    console.log("نتيجة تحديث آخر ظهور:", { data, error });

    if (error) {
      console.error("خطأ تحديث آخر ظهور:", error);
    }
  };


  const startLastSeen = () => {
    if (lastSeenInterval) {
      clearInterval(lastSeenInterval);
    }

    updateLastSeen();

    lastSeenInterval = setInterval(() => {
      updateLastSeen();
    }, 60 * 1000);
  };

  async function checkLogin() {
    const { data } = await supabase.auth.getSession();

    setIsLoggedIn(!!data.session);

    if (data.session?.user) {
      startLastSeen();
    }
  }

  checkLogin();

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    setIsLoggedIn(!!session);

    if (session?.user) {
      setTimeout(() => {
        loadNotifications(session.user.id);
      }, 0);

      startLastSeen();
    } else {
      setNotifications([]);
      setUnreadNotificationsCount(0);

      if (lastSeenInterval) {
        clearInterval(lastSeenInterval);
        lastSeenInterval = null;
      }
    }
  });

  return () => {
    subscription.unsubscribe();

    if (lastSeenInterval) {
      clearInterval(lastSeenInterval);
    }
  };
}, []);
useEffect(() => {
  async function loadSiteSettings() {
    const { data, error } = await supabase
      .from("site_settings")
      .select("site_name, logo_url, hero_image_url, contact_email, contact_phone, allow_new_ads, subscriptions_enabled, usd_syp_rate")
      .eq("id", 1)
      .single();

    if (error) {
      console.error("خطأ تحميل إعدادات الموقع:", error);
      return;
    }

    setSiteName(data.site_name || "Sooq.Sy");
    const latestHeroImage = data.hero_image_url || "";
    setHeroImageUrl(latestHeroImage);
    try {
      if (latestHeroImage) {
        localStorage.setItem("sooq_hero_image_url", latestHeroImage);
      } else {
        localStorage.removeItem("sooq_hero_image_url");
      }
    } catch {
      console.warn("تعذر حفظ صورة الواجهة محلياً");
    }
    setContactEmail(data.contact_email || "");
    setContactPhone(data.contact_phone || "");
    setAllowNewAds(data.allow_new_ads ?? true);
    setSubscriptionsEnabled(data.subscriptions_enabled ?? false);
    setExchangeRate(Number(data.usd_syp_rate) || 0);
  }

  loadSiteSettings();
}, []);

useEffect(() => {
  const channel = supabase
    .channel("home-unread-messages")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "messages",
      },
      async (payload) => {
        if (payload.eventType !== "INSERT") return;

        const newMessage = payload.new as {
          conversation_id: string;
          sender_id: string;
          body: string;
        };

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user || newMessage.sender_id === user.id) return;

        const { data: conversation, error: conversationError } =
          await supabase
            .from("conversations")
            .select("buyer_id, seller_id")
            .eq("id", newMessage.conversation_id)
            .single();

        if (conversationError || !conversation) {
          console.log("تعذر جلب المحادثة:", conversationError);
          return;
        }

        const isRecipient =
          conversation.buyer_id === user.id ||
          conversation.seller_id === user.id;

        if (!isRecipient) return;

        const { data: sender } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", newMessage.sender_id)
          .maybeSingle();

        setMessageNotification({
          conversationId: newMessage.conversation_id,
          senderName: sender?.display_name || "مستخدم",
          message: newMessage.body,
        });
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}, []);

useEffect(() => {
  let active = true;

  const refreshAds = () => {
    void loadAdsCached<Ad[]>(
      "home:approved:sale",
      async () => {
        const { data, error } = await supabase
          .from("ads")
          .select(`
            id,
            title,
            description,
            price,
            currency,
            listing_type,
            category_id,
            city_id,
            condition,
            created_at,
            is_featured,
            categories(name_ar),
            cities(name_ar),
            ad_images(image_path, sort_order)
          `)
          .eq("status", "approved")
          .eq("listing_type", "sale")
          .order("created_at", { ascending: false });

        if (error) throw error;

        return Promise.all(
          (data ?? []).map(async (ad: any) => {
            const sortedImages = (ad.ad_images ?? []).sort(
              (a: any, b: any) => a.sort_order - b.sort_order
            );

            const signedImages = await Promise.all(
              sortedImages.map(async (image: any) => {
                const { data: imageData, error: imageError } =
                  await supabase.storage
                    .from("ad-images")
                    .createSignedUrl(image.image_path, 3600);

                if (imageError) {
                  console.error("خطأ تحميل الصورة:", imageError);
                  return "";
                }

                return imageData.signedUrl;
              })
            );

            return {
              id: ad.id,
              city_id: ad.city_id,
              title: ad.title,
              category_id: ad.category_id,
              description: ad.description,
              price: ad.price,
              currency: ad.currency,
              listing_type: ad.listing_type,
              condition: ad.condition,
              created_at: ad.created_at,
              is_featured: ad.is_featured ?? false,
              category_name: ad.categories?.name_ar ?? "",
              city_name: ad.cities?.name_ar ?? "",
              images: signedImages.filter(Boolean),
            } as Ad;
          })
        );
      },
      (cachedAds) => {
        if (active) {
          setAds(cachedAds);
          setAdsLoading(false);
        }
      }
    ).catch((error) => {
      console.error("خطأ تحميل الإعلانات:", error);
      if (active) setAdsLoading(false);
    });
  };

  const unsubscribe = subscribeToAdsUpdates(refreshAds);
  refreshAds();

  void (async () => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!active) return;

    if (user) {
      const { data: favorites, error: favoritesError } = await supabase
        .from("favorites")
        .select("ad_id")
        .eq("user_id", user.id);

      if (favoritesError) {
        console.error("خطأ تحميل المفضلة:", favoritesError);
      } else if (active) {
        setFavoriteAdIds((favorites ?? []).map((item) => item.ad_id));
      }
    } else {
      setFavoriteAdIds([]);
    }
  })();

  return () => {
    active = false;
    unsubscribe();
  };
}, []);

useEffect(() => {
  let active = true;
  async function loadFeaturedStores() {
    const { data, error } = await supabase
      .from("stores")
      .select("id,name,business_type,description,governorate,city,logo_url,cover_url")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(8);
    if (error) console.error("تعذر تحميل المتاجر:", error);
    if (active) {
      setFeaturedStores((data ?? []) as StorePreview[]);
      setFeaturedStoresLoading(false);
    }
  }
  loadFeaturedStores();
  return () => { active = false; };
}, []);

useEffect(() => {
  let active = true;

  const refreshFeaturedAds = () => {
    void loadAdsCached<Ad[]>(
      "home:hero:sale:v4",
      async () => {
        const { data: pinnedCampaigns, error: campaignsError } = await supabase
          .rpc("get_homepage_pinned_ad_ids");

        if (campaignsError) throw campaignsError;

        const pinnedAdIds = [
          ...new Set(
            (pinnedCampaigns ?? [])
              .map((campaign: { ad_id: string }) => campaign.ad_id)
              .filter(Boolean)
          ),
        ] as string[];

        if (pinnedAdIds.length === 0) {
          console.log("HERO ADS: لا توجد حملات مثبتة ونشطة حالياً.");
          return [];
        }

        const { data, error } = await supabase
          .from("ads")
          .select(`
            id,
            title,
            description,
            price,
            currency,
            listing_type,
            category_id,
            city_id,
            condition,
            created_at,
            is_featured,
            categories(name_ar),
            cities(name_ar),
            ad_images(image_path, sort_order)
          `)
          .in("id", pinnedAdIds)
          .eq("status", "approved")
          .eq("listing_type", "sale")
          .order("created_at", { ascending: false })


        if (error) throw error;
        console.log("HERO ADS DIAGNOSTIC:", {
  count: data?.length ?? 0,
  featured: data?.filter((ad: any) => ad.is_featured).length ?? 0,
  ads: data?.map((ad: any) => ({
    id: ad.id,
    title: ad.title,
    is_featured: ad.is_featured,
    status: ad.status,
    listing_type: ad.listing_type,
  })),
});

        return Promise.all(
          (data ?? []).map(async (ad: any) => {
            const sortedImages = (ad.ad_images ?? []).sort(
              (a: any, b: any) => a.sort_order - b.sort_order
            );

            const firstImage = sortedImages[0];
            let heroImageUrl = "";
            let originalImageUrl = "";

            if (firstImage?.image_path) {
              const { data: originalData, error: originalError } =
                await supabase.storage
                  .from("ad-images")
                  .createSignedUrl(firstImage.image_path, 3600);

              if (!originalError && originalData?.signedUrl) {
                originalImageUrl = originalData.signedUrl;
              }

              const { data: imageData, error: imageError } =
                await supabase.storage
                  .from("ad-images")
                  .createSignedUrl(firstImage.image_path, 3600, {
                    transform: {
                      width: 1200,
                      height: 480,
                      resize: "cover",
                      quality: 75,
                    },
                  });

              if (!imageError && imageData?.signedUrl) {
                heroImageUrl = imageData.signedUrl;
              } else {
                console.warn("تعذر إنشاء الصورة المحسّنة، سيتم استخدام الصورة الأصلية:", imageError);
                heroImageUrl = originalImageUrl;
              }
            }
            return {
              id: ad.id,
              city_id: ad.city_id,
              title: ad.title,
              category_id: ad.category_id,
              description: ad.description,
              price: ad.price,
              currency: ad.currency,
              listing_type: ad.listing_type,
              condition: ad.condition,
              created_at: ad.created_at,
              is_featured: true,
              category_name: ad.categories?.name_ar ?? "",
              city_name: ad.cities?.name_ar ?? "",
              images: [heroImageUrl, originalImageUrl].filter((url, index, all) => Boolean(url) && all.indexOf(url) === index),
            } as Ad;
          })
        );
      },
      (cachedAds) => {
        if (active) {
setFeaturedAds(cachedAds);

console.log("HERO STATE UPDATED:", {
  count: cachedAds.length,
  activeSlide: activeHeroSlide,
  firstAd: cachedAds[0]?.title,
  firstImage: cachedAds[0]?.images?.[0],
});

setFeaturedAdsLoading(false);
        }
      }
    ).catch((error) => {
      console.error("خطأ تحميل الإعلانات المميزة:", error);
      if (active) setFeaturedAdsLoading(false);
    });
  };

  const unsubscribe = subscribeToAdsUpdates(refreshFeaturedAds);
  refreshFeaturedAds();

  return () => {
    active = false;
    unsubscribe();
  };
}, []);

useEffect(() => {
  const slideCount = featuredAds.length;
  if (slideCount < 2) return;
  if (activeHeroSlide !== -1 && activeHeroSlide !== slideCount) return;

  const fallback = window.setTimeout(() => {
    setIsHeroResetting(true);
    setActiveHeroSlide(activeHeroSlide === -1 ? slideCount - 1 : 0);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setIsHeroResetting(false));
    });
  }, 700);

  return () => window.clearTimeout(fallback);
}, [activeHeroSlide, featuredAds.length]);

useEffect(() => {
  const slideCount = featuredAds.length;
  if (slideCount < 2 || isHeroPaused || isHeroDragging) return;

  const timer = window.setInterval(() => {
    setActiveHeroSlide((current) =>
      current >= slideCount - 1 ? slideCount : current + 1
    );
  }, 5000);

  return () => {
    window.clearInterval(timer);
  };
}, [featuredAds.length, isHeroPaused, isHeroDragging]);

useEffect(() => {
  setActiveHeroSlide(0);
}, [featuredAds.length]);

useEffect(() => {
  let active = true;

  const refreshDonations = () => {
    void loadAdsCached<Ad[]>(
      "home:donations",
      async () => {
        const { data, error } = await supabase
          .from("ads")
          .select(`
            id,
            title,
            description,
            price,
            currency,
            listing_type,
            category_id,
            city_id,
            condition,
            created_at,
            categories(name_ar),
            cities(name_ar),
            ad_images(image_path, sort_order)
          `)
          .eq("status", "approved")
          .eq("listing_type", "donation")
          .order("created_at", { ascending: false });

        if (error) throw error;

        console.log("FEATURED ADS QUERY:", {
  count: data?.length ?? 0,
  error,
  ads: data,
});

        return await Promise.all(
          (data ?? []).map(async (ad: any) => {
            const sortedImages = (ad.ad_images ?? []).sort(
              (a: any, b: any) => a.sort_order - b.sort_order
            );

            const signedImages = await Promise.all(
              sortedImages.map(async (image: any) => {
                const { data: imageData, error: imageError } =
                  await supabase.storage
                    .from("ad-images")
                    .createSignedUrl(image.image_path, 3600);

                if (imageError) {
                  console.error("خطأ تحميل صورة التبرع:", imageError);
                  return "";
                }

                return imageData.signedUrl;
              })
            );

            return {
              id: ad.id,
              city_id: ad.city_id,
              title: ad.title,
              category_id: ad.category_id,
              description: ad.description,
              price: ad.price,
              currency: ad.currency,
              listing_type: ad.listing_type,
              condition: ad.condition,
              created_at: ad.created_at,
              category_name: ad.categories?.name_ar ?? "",
              city_name: ad.cities?.name_ar ?? "",
              images: signedImages.filter(Boolean),
            } as Ad;
          })
        );
      },
      (cachedDonations) => {
        if (active) {
          setDonations(cachedDonations);
          setDonationsLoading(false);
        }
      }
    ).catch((error) => {
      console.error("خطأ تحميل التبرعات:", error);
      if (active) setDonationsLoading(false);
    });
  };

  const unsubscribe = subscribeToAdsUpdates(refreshDonations);
  refreshDonations();

  return () => {
    active = false;
    unsubscribe();
  };
}, []);

useEffect(() => {
  async function loadCategories() {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name_ar, icon, parent_id, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      console.error("خطأ تحميل التصنيفات:", error);
    } else {
      setCategories((data ?? []) as Category[]);
    }

    setCategoriesLoading(false);
  }

  loadCategories();
}, []);
useEffect(() => {
  async function loadGovernorates() {
    const { data, error } = await supabase
      .from("governorates")
.select("id, name_ar")
      .eq("is_active", true)
      .order("name_ar", { ascending: true });

    if (error) {
      console.error("خطأ تحميل المحافظات:", error);
    } else {
      setGovernorates((data ?? []) as Governorate[]);
    }
  }

  loadGovernorates();
}, []);
useEffect(() => {
  async function loadCities() {
    const { data, error } = await supabase
      .from("cities")
.select("id, name_ar, governorate_id, latitude, longitude")
      .eq("is_active", true)
      .order("name_ar", { ascending: true });
    if (error) {
      console.error("خطأ تحميل المدن:", error);
    } else {
      setCities((data ?? []) as City[]);
    }

    setCitiesLoading(false);
  }

  loadCities();
}, []);

useEffect(() => {
  let active = true;
  let requestNumber = 0;

  const loadUserCity = async (userId: string | null) => {
    const currentRequest = ++requestNumber;

    if (!userId) {
      if (active) setUserCityId(null);
      return;
    }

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
const filteredLatestAds = ads.filter((ad) => {
  const matchesCategory =
    selectedSubCategory !== null
      ? Number(ad.category_id) === selectedSubCategory
      : selectedCategory === null ||
        Number(ad.category_id) === selectedCategory ||
        categories.some(
          (sub) =>
            sub.parent_id === selectedCategory &&
            sub.id === Number(ad.category_id)
        );

  const matchesCity =
    selectedCity !== ""
      ? String(ad.city_id) === selectedCity
      : selectedGovernorate === "" ||
        cities.some(
          (city) =>
            String(city.governorate_id) === selectedGovernorate &&
            city.id === ad.city_id
        );

  const query = searchQuery.trim().toLowerCase();

  const matchesSearch =
    query === "" ||
    ad.title.toLowerCase().includes(query) ||
    ad.description.toLowerCase().includes(query);

const matchesCondition = selectedConditions.includes(
  ad.condition as "new" | "used"
);
  return (
  !ad.is_featured &&
  matchesCategory &&
  matchesSearch &&
  matchesCity &&
  matchesCondition
);
});

  return (
    <div dir="rtl" className="min-h-screen bg-brand-bg pb-[calc(6rem+env(safe-area-inset-bottom))] text-slate-800 md:pb-0">

      {/* <button
  onClick={() => navigate("/device-key-test")}
  className="fixed bottom-24 right-4 z-[99999] rounded-xl bg-red-600 px-4 py-3 font-bold text-white shadow-lg"
>
  فحص مفتاح الجهاز
</button> */}

      {messageNotification && (
  <div className="fixed bottom-5 left-5 z-[99999] w-[calc(100%-2.5rem)] max-w-sm rounded-2xl border border-emerald-100 bg-white p-4 shadow-2xl">
    <div className="flex items-start justify-between gap-3">
      <button
        onClick={() => {
          const conversationId = messageNotification.conversationId;
          setMessageNotification(null);
          navigate(`/messages/${conversationId}`);
        }}
        className="flex-1 text-right"
      >
        <p className="font-black text-emerald-700">
          رسالة جديدة من {messageNotification.senderName}
        </p>
        <p className="mt-2 line-clamp-2 text-sm text-slate-600">
          {messageNotification.message}
        </p>
        <p className="mt-2 text-xs font-bold text-emerald-600">
          اضغط لعرض المحادثة
        </p>
      </button>

      <button
        onClick={() => setMessageNotification(null)}
        className="text-xl font-bold text-slate-400 hover:text-red-500"
        aria-label="إغلاق الإشعار"
      >

      </button>
    </div>
  </div>
)}



<header className="relative sticky top-0 z-50 border-b border-emerald-100/70 bg-white/95 shadow-[0_2px_18px_rgba(15,23,42,0.035)] backdrop-blur-xl">
<span className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-l from-transparent via-brand-gold to-transparent" />
  <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr] items-center gap-x-5 gap-y-4 px-3 py-3 sm:px-5 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-6 md:py-4">

    {/* الشعار */}
    <a
      href="/"
      className="group flex min-w-0 items-center gap-2.5 md:col-start-1 md:row-start-1"
    >

      <div className="group flex shrink-0 items-center gap-3">

        {/* اللوغو على اليسار */}
        <div className="order-1 shrink-0 rounded-2xl bg-emerald-50 p-1 shadow-sm ring-1 ring-emerald-100/80 transition duration-300 group-hover:scale-[1.03] group-hover:shadow-md">
          <img
            src="/app-icon.png?v=1"
            alt="Sooq.Sy"
            className="h-10 w-10 rounded-xl object-contain sm:h-11 sm:w-11"
          />
        </div>

        {/* اسم الموقع والوصف */}
        <div className="order-2 flex min-w-0 flex-col justify-center">
          <div className="group relative inline-flex w-fit items-center">
<span className="absolute -inset-2 rounded-2xl bg-emerald-400/10 blur-lg animate-pulse" />

                        <h1
              dir="ltr"
              className="relative bg-gradient-to-r from-brand-dark via-brand to-brand-dark bg-clip-text text-xl font-black tracking-tight text-transparent drop-shadow-sm animate-[softFloat_3s_ease-in-out_infinite] sm:text-2xl"
            >
              {siteName}
            </h1>

            <span className="absolute -right-2 -top-1 h-2 w-2 rounded-full bg-brand-gold shadow-[0_0_10px_rgba(255,214,10,0.7)] animate-ping" />
          </div>

          <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-600 sm:text-[11px]">
            السوق السوري للإعلانات المبوبة
          </p>
        </div>

      </div>
    </a>

    {/* الإشعارات */}
    <div className="absolute end-3 top-3 z-[80]">
      <button
        type="button"
        onClick={toggleNotifications}
        aria-label="الإشعارات"
        title="الإشعارات"
        className={`group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 active:scale-95 ${
          showNotifications
            ? "border-emerald-200 bg-emerald-100 text-emerald-700 shadow-sm"
            : "border-emerald-100 bg-emerald-50/70 text-emerald-700 hover:border-emerald-200 hover:bg-emerald-100 hover:shadow-sm"
        }`}
      >
        <Bell
          size={20}
          strokeWidth={2}
          className={`transition-transform duration-200 ${
            showNotifications
              ? "scale-105"
              : "group-hover:-rotate-12 group-hover:scale-105"
          }`}
        />

        {unreadNotificationsCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1 text-[11px] font-black leading-none text-white shadow-sm">
            {unreadNotificationsCount > 99
              ? "99+"
              : unreadNotificationsCount}
          </span>
        )}
      </button>

      {showNotifications && (
        <div className={`absolute end-0 top-full z-[70] mt-3 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-emerald-100/80 bg-white shadow-[0_16px_50px_rgba(15,23,42,0.14)] sooq-notification-panel ${isClosingNotifications ? "is-closing" : ""}`}>
          <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700">
                <Bell size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-emerald-950">الإشعارات</h3>
                <p className="mt-0.5 text-[11px] text-emerald-600">
                  آخر التحديثات والتنبيهات
                </p>
              </div>
            </div>

            {unreadNotificationsCount > 0 && (
              <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600">
                {unreadNotificationsCount} جديد
              </span>
            )}
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                <div className="mb-3 rounded-2xl bg-emerald-50 p-3 text-emerald-500">
                  <Bell size={23} />
                </div>
                <p className="text-sm font-semibold text-emerald-800">
                  لا توجد إشعارات حالياً
                </p>
                <p className="mt-1 text-xs text-emerald-500">
                  ستظهر تحديثاتك الجديدة هنا
                </p>
              </div>
            ) : (
              notifications.map((item: any) => {
                const notification = Array.isArray(item.notifications)
                  ? item.notifications[0]
                  : item.notifications;

                return (
                  <div
                    key={item.id}
                    className={`border-b border-emerald-100/80 p-4 transition-colors duration-200 ${
                      !item.read_at ? "bg-emerald-50/70" : "bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          !item.read_at ? "bg-emerald-500" : "bg-transparent"
                        }`}
                      />

                      <div
                        role="button"
                        tabIndex={0}
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={async () => {
                          if (!item.read_at) {
                            await markNotificationAsRead(item.id);
                          }

                          closeNotifications();

                          if (
                            notification?.title === "طلب شراء جديد" ||
                            notification?.body?.startsWith("لديك طلب شراء جديد للإعلان:")
                          ) {
                            navigate("/my-sales");
                            return;
                          }

                          const link = notification?.link;
                          if (!link) return;

                          try {
                            const url = new URL(link, window.location.origin);
                            const isOwnHost =
                              url.origin === window.location.origin ||
                              url.hostname === "sooq-sy.pages.dev" ||
                              url.hostname === "nemer92.github.io";

                            if (!isOwnHost) {
                              window.open(link, "_blank", "noopener,noreferrer");
                              return;
                            }

                            const adMatch = url.pathname.match(/\/ad\/([^/]+)\/?$/i);

                            if (adMatch) {
                              navigate(`/ad/${encodeURIComponent(adMatch[1])}`);
                            } else {
                              navigate(url.pathname + url.search + url.hash);
                            }
                          } catch (error) {
                            console.error("Invalid notification link:", error);
                          }
                        }}
                      >
                        <p className="text-sm font-bold text-emerald-950">
                          {notification?.title}
                        </p>

                        <p className="mt-1 whitespace-pre-line text-sm leading-7 text-emerald-800">
                          {notification?.body}
                        </p>

                        <p className="mt-2 text-[11px] font-medium text-emerald-500">
                          {new Date(item.created_at).toLocaleString("ar")}
                        </p>
                      </div>

                      <button
                        type="button"
                        title="حذف الإشعار"
                        aria-label="حذف الإشعار"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDeleteTarget({ type: "one", id: item.id });
                        }}
                        className="relative z-20 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 shadow-sm active:scale-90"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>

    {/* روابط الحساب - الكمبيوتر */}
    <div className="hidden min-w-0 flex-wrap items-center justify-end gap-1.5 lg:gap-2 md:col-start-2 md:row-start-1 md:flex">
      {isLoggedIn ? (
        <>
          <button
            onClick={() => navigate("/my-ads")}
            className="group flex items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2.5 text-sm font-semibold text-emerald-700 transition-all duration-200 hover:bg-emerald-50 hover:text-emerald-800 lg:px-3"
          >
            <UserRound size={17} className="transition-transform group-hover:scale-110" />
            إعلاناتي
          </button>

          <button
            onClick={() => navigate("/profile")}
            className="group flex items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2.5 text-sm font-semibold text-emerald-700 transition-all duration-200 hover:bg-emerald-50 hover:text-emerald-800 lg:px-3"
          >
            <UserRound size={17} className="transition-transform group-hover:scale-110" />
            الملف الشخصي
          </button>

          <button
            onClick={async () => {
              try {
                const {
                  data: { user },
                  error: userError,
                } = await supabase.auth.getUser();

                if (userError || !user) {
                  alert("يرجى تسجيل الدخول أولاً.");
                  return;
                }

                const { data: referralData, error: referralError } =
                  await supabase
                    .from("referral_codes")
                    .select("code")
                    .eq("user_id", user.id)
                    .single();

                if (referralError || !referralData?.code) {
                  alert("تعذر تحميل رابط الدعوة، حاول مرة أخرى.");
                  return;
                }

                const basePath = window.location.pathname.startsWith("/sooq-sy")
                  ? "/sooq-sy"
                  : "";

                const link = `${window.location.origin}${basePath}/auth?ref=${encodeURIComponent(referralData.code)}`;

                const shareTitle = "انضم إلى Sooq.Sy";
                const shareText =
                  "شارك تطبيق سوق سوريا مع أصدقائك وادعهم للانضمام، واربح النقاط!";

                if (Capacitor.isNativePlatform()) {
                  await Share.share({
                    title: shareTitle,
                    text: `${shareText}\n${link}`,
                    url: link,
                    dialogTitle: "مشاركة رابط الدعوة",
                  });
                } else if (navigator.share) {
                  await navigator.share({
                    title: shareTitle,
                    text: shareText,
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
            }}
            className="mt-1 flex w-full items-center gap-3 rounded-xl border border-emerald-100 bg-gradient-to-l from-emerald-50 to-white px-3 py-3 text-right text-sm font-bold text-emerald-800 transition hover:border-emerald-200 hover:bg-emerald-50 active:scale-[0.99]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Gift size={19} />
            </span>

            <span className="flex-1">
              <span className="block">شارك التطبيق واربح نقاط</span>
              <span className="mt-0.5 block text-[11px] font-medium text-emerald-600">
                ادعُ أصدقاءك واكسب المكافآت
              </span>
            </span>

            <Share2 size={17} className="text-emerald-600" />
          </button>

          <button
            type="button"
            onClick={openCustomerSupport}
            className="group relative flex items-center gap-2 whitespace-nowrap rounded-xl border border-sky-100 bg-sky-50 px-3 py-2.5 text-sm font-bold text-sky-700 transition-all hover:bg-sky-100"
          >
            {hasUnreadSupport && (
              <span className="absolute -top-1 -left-1 z-50 h-3.5 w-3.5 rounded-full border-2 border-white bg-red-600" />
            )}
            <Headset size={17} />
            خدمة العملاء
          </button>

          <button
            onClick={() => navigate("/favorites")}
            className="group flex items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2.5 text-sm font-semibold text-rose-600 transition-all duration-200 hover:bg-rose-50 hover:text-rose-700 lg:px-3"
          >
            <Heart size={17} className="transition-transform group-hover:scale-110" />
            <span>مفضلتي</span>
            {favoriteAdIds.length > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white shadow-sm shadow-rose-200">
                {favoriteAdIds.length}
              </span>
            )}
          </button>

          <button
            onClick={async () => {
              const confirmed = await window.sooqConfirm(
                "هل أنت متأكد أنك تريد تسجيل الخروج؟"
              );

              if (!confirmed) return;

              const { error } = await supabase.auth.signOut();

              if (error) {
                alert("تعذر تسجيل الخروج، حاول مرة أخرى.");
                return;
              }

              navigate("/");
            }}
            className="group flex items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2.5 text-sm font-semibold text-emerald-600 transition-all duration-200 hover:bg-rose-50 hover:text-rose-600 lg:px-3"
          >
            <LogOut size={17} className="transition-transform group-hover:-translate-x-0.5" />
            تسجيل الخروج
          </button>
        </>
      ) : (
        <>
          <button
            onClick={() => navigate("/auth")}
            className="flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold text-emerald-700 transition-all hover:bg-emerald-50 hover:text-emerald-800"
          >
            <UserRound size={17} />
            تسجيل الدخول
          </button>

          <a
            href="https://sooq-sy.pages.dev/app.apk"
            download="Sooq-SY.apk"
            className="group flex items-center gap-2 whitespace-nowrap rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-700 transition-all duration-200 hover:border-emerald-200 hover:bg-emerald-100"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-5 w-5 transition-transform group-hover:-translate-y-0.5"
            >
              <path d="M17.6 9.48 19.44 6.3a.5.5 0 0 0-.86-.5l-1.86 3.22a11.3 11.3 0 0 0-9.44 0L5.42 5.8a.5.5 0 1 0-.86.5L6.4 9.48A10.2 10.2 0 0 0 2 17h20a10.2 10.2 0 0 0-4.4-7.52ZM7.5 13.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm9 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
            </svg>
            تحميل تطبيق Sooq.Sy
            <span className="mr-auto text-emerald-500">↓</span>
          </a>
        </>
      )}

      {allowNewAds && (
        <div className="flex items-center gap-2 border-r border-emerald-100 pr-2">
          <button
            onClick={() => navigate("/add-ad?type=donation")}
            className="group flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-l from-rose-500 to-rose-600 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm shadow-rose-200/70 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-rose-200/80 active:translate-y-0"
          >
            <Heart size={17} className="transition-transform group-hover:scale-110" />
            تبرع الآن
          </button>

          <button
            onClick={() => navigate("/add-ad")}
            className="group flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-l from-emerald-600 to-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-emerald-200/70 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-emerald-200/80 active:translate-y-0"
          >
            <Plus size={18} className="transition-transform group-hover:rotate-90" />
            أضف إعلانك
          </button>
        </div>
      )}
    </div>

    {/* البحث والفلاتر - الكمبيوتر */}
    <div className="hidden min-w-0 items-center gap-3 md:col-span-2 md:row-start-2 md:flex">
      <div className="flex h-12 min-w-0 flex-1 items-center overflow-hidden rounded-2xl border border-emerald-100 bg-emerald-50/50 shadow-sm transition-all duration-200 focus-within:border-emerald-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-50">
        <Search size={19} className="mr-4 shrink-0 text-emerald-600" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              document.getElementById("ads-section")?.scrollIntoView({
                behavior: "smooth",
              });
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-emerald-950 outline-none placeholder:text-emerald-400"
          placeholder="شو عم تدور عليه؟ ابحث عن أي شيء..."
        />

        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mx-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-500 transition hover:bg-rose-50 hover:text-rose-600"
          >
            مسح
          </button>
        )}
      </div>


    </div>
  </div>

  {/* إشعارات الموبايل */}
  {showNotifications && (
    <div
      className={`fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/45 px-3 pt-14 backdrop-blur-sm md:hidden sm:px-4 sm:pt-20 sooq-notification-backdrop ${isClosingNotifications ? "is-closing" : ""}`}
      onClick={() => closeNotifications()}
    >
      <div
        className={`w-full max-w-md overflow-hidden rounded-[26px] border border-white/80 bg-[#f8faf9] shadow-[0_24px_80px_rgba(15,23,42,0.22)] sooq-notification-panel ${isClosingNotifications ? "is-closing" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* رأس النافذة */}
        <div className="relative overflow-hidden bg-gradient-to-l from-emerald-800 via-emerald-700 to-green-600 px-5 pb-5 pt-5">
          <div className="pointer-events-none absolute -left-8 -top-12 h-36 w-36 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-12 right-20 h-28 w-28 rounded-full bg-white/10" />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/15 text-white shadow-inner">
                <Bell size={22} />
              </div>

              <div>
                <h3 className="text-base font-black text-white">
                  الإشعارات
                </h3>
                <p className="mt-1 text-[11px] font-medium text-emerald-100">
                  كل جديد يخص حسابك
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => closeNotifications()}
              aria-label="إغلاق الإشعارات"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
            >
              <X size={18} />
            </button>
          </div>

          <div className="relative mt-4 flex items-center justify-between rounded-xl border border-white/15 bg-white/10 px-3 py-2">
            <span className="text-xs font-medium text-emerald-50">
              لديك إشعارات لمتابعتها
            </span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-black text-emerald-800">
              {notifications.filter((item: any) => !item.read_at).length} غير مقروء
            </span>
          </div>
        </div>

        {/* محتوى الإشعارات */}
        <div className="max-h-[65vh] overflow-y-auto px-3 py-3">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 bg-white px-5 py-12 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600">
                <Bell size={28} strokeWidth={1.7} />
              </div>
              <p className="text-sm font-extrabold text-emerald-800">
                لا توجد إشعارات حالياً
              </p>
              <p className="mt-1.5 text-xs text-emerald-500">
                ستظهر إشعاراتك الجديدة هنا
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((item: any) => {
                const notification = Array.isArray(item.notifications)
                  ? item.notifications[0]
                  : item.notifications;

                const openNotification = async () => {
                  if (!item.read_at) {
                    await markNotificationAsRead(item.id);
                  }

                  closeNotifications();

                  if (
                    notification?.title === "طلب شراء جديد" ||
                    notification?.body?.startsWith("لديك طلب شراء جديد للإعلان:")
                  ) {
                    navigate("/my-sales");
                    return;
                  }

                  const link = notification?.link;
                  if (!link) return;

                  try {
                    const url = new URL(link, window.location.origin);
                    const isOwnHost =
                      url.origin === window.location.origin ||
                      url.hostname === "sooq-sy.pages.dev" ||
                      url.hostname === "nemer92.github.io";

                    if (!isOwnHost) {
                      window.open(link, "_blank", "noopener,noreferrer");
                      return;
                    }

                    const adMatch = url.pathname.match(/\/ad\/([^/]+)\/?$/i);

                    if (adMatch) {
                      navigate(`/ad/${encodeURIComponent(adMatch[1])}`);
                    } else {
                      navigate(url.pathname + url.search + url.hash);
                    }
                  } catch (error) {
                    console.error("Invalid notification link:", error);
                  }
                };

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 transition-all duration-200 ${
                      !item.read_at
                        ? "border-emerald-100 bg-white shadow-[0_3px_12px_rgba(16,185,129,0.07)]"
                        : "border-emerald-100 bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          !item.read_at
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-emerald-50 text-emerald-500"
                        }`}
                      >
                        <Bell size={18} />
                      </div>

                      <div
                        role="button"
                        tabIndex={0}
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={openNotification}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openNotification();
                          }
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[13px] font-extrabold leading-6 text-emerald-950">
                            {notification?.title}
                          </p>

                          {!item.read_at && (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-50" />
                          )}
                        </div>

                        <p className="mt-1 whitespace-pre-line text-xs leading-6 text-emerald-800">
                          {notification?.body}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between">
                          <span className="text-[11px] font-medium text-emerald-500">
                            {new Date(item.created_at).toLocaleString("ar")}
                          </span>

                          {notification?.link && (
                            <span className="text-[11px] font-bold text-emerald-700">
                              عرض التفاصيل ←
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        title="حذف الإشعار"
                        aria-label="حذف الإشعار"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDeleteTarget({ type: "one", id: item.id });
                        }}
                        className="relative z-20 pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 shadow-sm transition hover:bg-red-100 active:scale-90"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* أسفل النافذة */}
        <div className="space-y-2 border-t border-emerald-100 bg-white px-4 py-3">
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={() => setDeleteTarget({ type: "all" })}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-100 bg-rose-50 py-2.5 text-xs font-extrabold text-rose-600 transition hover:bg-rose-100 active:scale-[0.99]"
            >
              <Trash2 size={15} />
              حذف جميع الإشعارات
            </button>
          )}

          <button
            type="button"
            onClick={() => closeNotifications()}
            className="w-full rounded-xl bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-800"
          >
            إغلاق الإشعارات
          </button>
        </div>
      </div>
    </div>
  )}

  {deleteTarget && (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4"
      onClick={() => {
        if (!isDeletingNotification) {
          setDeleteTarget(null);
        }
      }}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-2 text-rose-600">
          <Trash2 size={20} />
          <h3 className="font-bold">تأكيد الحذف</h3>
        </div>

        <p className="mb-5 text-sm leading-6 text-emerald-800">
          {deleteTarget.type === "all"
            ? "هل أنت متأكد من حذف جميع الإشعارات؟"
            : "هل أنت متأكد من حذف هذا الإشعار؟"}
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            disabled={isDeletingNotification}
            className="flex-1 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 disabled:opacity-50"
          >
            إلغاء
          </button>

          <button
            type="button"
            onClick={confirmDeleteNotification}
            disabled={isDeletingNotification}
            className="flex-1 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {isDeletingNotification ? "جارٍ الحذف..." : "تأكيد الحذف"}
          </button>
        </div>
      </div>
    </div>
  )}

  {/* البحث والفلاتر - الموبايل */}
  <div className="border-t border-emerald-100 bg-emerald-50/40 px-3 py-2 md:hidden sm:px-5">
    <div className="mx-auto max-w-7xl">

      {/* البحث */}
      <div className="flex h-10 items-center gap-2 overflow-hidden rounded-xl border border-emerald-100/80 bg-white px-2.5 shadow-[0_1px_4px_rgba(15,23,42,0.04)] transition-all focus-within:border-emerald-300 focus-within:ring-2 focus-within:ring-emerald-50">
        <Search size={16} className="shrink-0 text-emerald-600" />

        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              document.getElementById("ads-section")?.scrollIntoView({
                behavior: "smooth",
              });
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-xs text-emerald-950 outline-none placeholder:text-emerald-400"
          placeholder="ابحث عن أي شيء في السوق..."
        />

        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="shrink-0 rounded-md px-1.5 py-1 text-[11px] font-semibold text-rose-500 transition hover:bg-rose-50"
          >
            مسح
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            document.getElementById("ads-section")?.scrollIntoView({
              behavior: "smooth",
            });
          }}
          className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700 active:scale-95"
        >
          بحث
        </button>
      </div>


    </div>
  </div>
</header>

<main className="mx-auto max-w-7xl px-5 pb-16">
       {/*  <div className="mt-4 rounded-xl bg-amber-100 p-4 text-center font-black text-amber-900">
  رسالة وسط البرنامج
</div>  */}
                <section
          dir="rtl"
          aria-label="Featured advertisements"
          onPointerDown={(event) => {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            if (featuredAds.length < 2) return;

            heroPointerStartX.current = event.clientX;
            heroDidSwipe.current = false;
            setHeroDragX(0);
            setIsHeroDragging(true);
            setIsHeroPaused(true);
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const startX = heroPointerStartX.current;
            if (startX === null) return;

            const deltaX = event.clientX - startX;
            setHeroDragX(deltaX);

            if (Math.abs(deltaX) >= 8) {
              heroDidSwipe.current = true;
            }
          }}
          onPointerUp={(event) => {
            const startX = heroPointerStartX.current;
            heroPointerStartX.current = null;

            if (startX === null) {
              setHeroDragX(0);
              setIsHeroDragging(false);
              setIsHeroPaused(false);
              return;
            }

            const deltaX = event.clientX - startX;
            const threshold = Math.max(55, event.currentTarget.clientWidth * 0.15);

            if (Math.abs(deltaX) >= threshold && featuredAds.length > 1) {
              setActiveHeroSlide((current) =>
                Math.max(-1, Math.min(featuredAds.length, current + (deltaX < 0 ? 1 : -1)))
              );
            }

            setHeroDragX(0);
            setIsHeroDragging(false);
            setIsHeroPaused(false);
          }}
          onPointerCancel={() => {
            heroPointerStartX.current = null;
            setHeroDragX(0);
            setIsHeroDragging(false);
            setIsHeroPaused(false);
          }}
          onClickCapture={(event) => {
            if (heroDidSwipe.current) {
              event.preventDefault();
              event.stopPropagation();
              heroDidSwipe.current = false;
            }
          }}
          onMouseEnter={() => setIsHeroPaused(true)}
          onMouseLeave={() => setIsHeroPaused(false)}
          onFocusCapture={() => setIsHeroPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsHeroPaused(false);
            }
          }}
          className="relative isolate touch-pan-y select-none mt-7 h-[220px] overflow-hidden rounded-[26px] border border-white/10 bg-brand-dark text-white shadow-[0_18px_55px_rgba(2,44,34,0.18)] sm:h-[260px] md:h-[290px] md:rounded-[30px] lg:h-[360px] xl:h-[400px]"
        >
          {featuredAds.length > 0 ? (
            <>
              <div
                dir="ltr"
                className="flex h-full w-full flex-row"
                style={{
                  transform: `translate3d(calc(-${(activeHeroSlide + (featuredAds.length > 1 ? 1 : 0)) * 100}% + ${heroDragX}px), 0, 0)`,
                  transition: isHeroDragging || isHeroResetting
                    ? "none"
                    : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                onTransitionEnd={(event) => {
                  if (
                    event.target !== event.currentTarget ||
                    event.propertyName !== "transform"
                  ) return;

                  const lastIndex = featuredAds.length - 1;

                  if (
                    activeHeroSlide === featuredAds.length ||
                    activeHeroSlide === -1
                  ) {
                    setIsHeroResetting(true);
                    setActiveHeroSlide(activeHeroSlide === -1 ? lastIndex : 0);

                    window.requestAnimationFrame(() => {
                      window.requestAnimationFrame(() => {
                        setIsHeroResetting(false);
                      });
                    });
                  }
                }}
              >
                {(featuredAds.length > 1
                  ? [featuredAds[featuredAds.length - 1], ...featuredAds, featuredAds[0]]
                  : featuredAds
                ).map((ad, index) => (
                  <button
                    key={`${ad.id}-${index}`}
                    type="button"
                    onClick={() => navigate(`/ad/${ad.id}`)}
                    aria-label={`View advertisement: ${ad.title}`}
                    className="group relative flex h-full w-full flex-shrink-0 flex-col items-start justify-center overflow-hidden text-right"
                  >
                    {ad.images?.[0] ? (
                      <img
                        src={ad.images[0]}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-in-out group-hover:scale-[1.035]"
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        onError={(event) => {
                          const image = event.currentTarget;
                          const fallback = ad.images?.[1];

                          if (fallback && image.dataset.fallbackTried !== "true") {
                            image.dataset.fallbackTried = "true";
                            image.src = fallback;
                          } else {
                            image.style.visibility = "hidden";
                          }
                        }}
                      />
                    ) : null}

                    <span className="absolute inset-0 bg-gradient-to-l from-[#031e19]/95 via-[#062b23]/75 to-[#062b23]/15" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-white/[0.03]" />


                    <span className="relative z-10 flex h-full w-full flex-col items-start justify-center px-12 pb-8 pt-16 sm:px-20 md:px-24">
                      <span className="absolute right-7 top-5 inline-flex items-center text-[11px] font-bold text-amber-100 drop-shadow-md sm:right-10 sm:top-6 sm:text-[12px]">
                        {"\u{1F525} \u0639\u0631\u0636 \u064A\u0633\u062A\u062D\u0642 \u0627\u0644\u0645\u0634\u0627\u0647\u062F\u0629"}
                      </span>

                      <span className={`absolute right-7 top-16 z-10 w-[calc(100%-3.5rem)] max-w-4xl text-right text-[17px] font-black leading-[1.5] tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.25)] sm:right-10 sm:top-[76px] sm:w-[calc(100%-5rem)] sm:text-[23px] md:text-[27px] md:leading-[1.4]`}>
                        {ad.title}
                      </span>

                      <span className="absolute bottom-5 right-7 flex items-center sm:bottom-6 sm:right-10">
                        <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-200/30 bg-emerald-700/80 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg backdrop-blur-md transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-emerald-100/50 group-hover:bg-emerald-600 sm:px-4 sm:text-[11px]">
                          {"\u0634\u0627\u0647\u062F \u0627\u0644\u0625\u0639\u0644\u0627\u0646"}
                          <ChevronDown
                            size={17}
                            className="rotate-90 transition-transform duration-300 group-hover:-translate-x-1"
                          />
                        </span>


                      </span>
                    </span>
                  </button>
                ))}
              </div>

              {featuredAds.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous advertisement"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setActiveHeroSlide((current) => Math.max(-1, current - 1))}
                    className="absolute left-3 top-1/2 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/20 text-2xl text-white/80 opacity-60 shadow-lg backdrop-blur-sm transition-all duration-300 hover:bg-black/40 hover:opacity-100 disabled:pointer-events-none disabled:opacity-0 sm:left-5 sm:h-10 sm:w-10"
                  >
                    ‹
                  </button>

                  <button
                    type="button"
                    aria-label="Next advertisement"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setActiveHeroSlide((current) => Math.min(featuredAds.length, current + 1))}
                    className="absolute right-3 top-1/2 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/20 text-2xl text-white/80 opacity-60 shadow-lg backdrop-blur-sm transition-all duration-300 hover:bg-black/40 hover:opacity-100 disabled:pointer-events-none disabled:opacity-0 sm:right-5 sm:h-10 sm:w-10"
                  >
                    ›
                  </button>
                </>
              )}
            </>
          ) : featuredAdsLoading ? (
            <div
              aria-hidden="true"
              className="h-full w-full animate-pulse bg-gradient-to-l from-emerald-950 via-emerald-900 to-emerald-950"
            />
          ) : (
            <div
              className="relative flex h-full flex-col items-start justify-center px-7 py-8 sm:px-12 md:px-16"
              style={heroImageUrl ? {
                backgroundImage: `linear-gradient(90deg, rgba(2,30,24,.96), rgba(2,44,34,.65)), url("${heroImageUrl}")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              } : undefined}
            >
              <span className="mb-5 inline-flex items-center rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-emerald-100 backdrop-blur-xl">
                {"\u0633\u0648\u0642 \u0648\u0627\u062D\u062F... \u0643\u0644 \u0645\u0627 \u062A\u0628\u062D\u062B \u0639\u0646\u0647"}
              </span>

              <h2 className="max-w-2xl text-2xl font-black leading-[1.4] tracking-tight sm:text-3xl md:text-4xl">
                {"\u0628\u064A\u0639 \u0648\u0627\u0634\u062A\u0631\u064A \u0628\u0643\u0644 \u0633\u0647\u0648\u0644\u0629"}
                <span className="block text-emerald-200">
                  {"\u0645\u0646 \u0623\u064A \u0645\u0643\u0627\u0646 \u0641\u064A \u0633\u0648\u0631\u064A\u0627"}
                </span>
              </h2>

              <p className="mt-3 max-w-xl text-xs leading-6 text-emerald-50/80 sm:text-sm">
                {"\u0627\u0643\u062A\u0634\u0641 \u0627\u0644\u0625\u0639\u0644\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0645\u064A\u0632\u0629\u060C \u0648\u0627\u0646\u0634\u0631 \u0625\u0639\u0644\u0627\u0646\u0643 \u0648\u062A\u0648\u0627\u0635\u0644 \u0645\u0628\u0627\u0634\u0631\u0629."}
              </p>

              {allowNewAds && (
                <button
                  type="button"
                  onClick={() => navigate("/add-ad")}
                  className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-2xl bg-white px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-emerald-50 sm:text-sm"
                >
                  <Plus size={16} />
                  {"\u0623\u0636\u0641 \u0625\u0639\u0644\u0627\u0646\u0643 \u0627\u0644\u0622\u0646"}
                </button>
              )}
            </div>
          )}
        </section>
{true && (



<section className="relative isolate mt-5 overflow-hidden rounded-2xl border border-brand-border bg-gradient-to-l from-brand-light via-white to-brand-cream/70 px-4 py-4 shadow-sm sm:mt-8 sm:rounded-3xl sm:p-6 md:flex md:items-center md:justify-between md:gap-5">

  <style>
    {`
      @keyframes premiumShine {
        0% {
          transform: translateX(-180%) skewX(-25deg);
          opacity: 0;
        }
        15% { opacity: 1; }
        70% { opacity: 1; }
        100% {
          transform: translateX(450%) skewX(-25deg);
          opacity: 0;
        }
      }

      @keyframes premiumGlow {
        0%, 100% {
          box-shadow: 0 0 10px rgba(16,185,129,.25),
                      0 0 20px rgba(16,185,129,.12);
        }
        50% {
          box-shadow: 0 0 22px rgba(16,185,129,.55),
                      0 0 42px rgba(245,158,11,.25);
        }
      }

      @keyframes starPulse {
        0%, 100% { transform: scale(1) rotate(0deg); }
        50% { transform: scale(1.18) rotate(12deg); }
      }
      /* حركات نافذة الإشعارات */
      @keyframes sooqNotifOpen {
        0% {
          opacity: 0;
          transform: scale(.06);
        }
        65% {
          opacity: 1;
          transform: scale(1.025);
        }
        100% {
          opacity: 1;
          transform: scale(1);
        }
      }

      @keyframes sooqNotifClose {
        0% {
          opacity: 1;
          transform: scale(1);
        }
        100% {
          opacity: 0;
          transform: scale(.06);
        }
      }

      @keyframes sooqNotifBackdropIn {
        from { opacity: 0; }
        to   { opacity: 1; }
      }

      @keyframes sooqNotifBackdropOut {
        from { opacity: 1; }
        to   { opacity: 0; }
      }

      .sooq-notification-panel {
        transform-origin: 20px -44px;
        animation: sooqNotifOpen 260ms cubic-bezier(.2,.8,.2,1) both;
        will-change: transform, opacity;
      }


      @media (min-width: 768px) {
        .sooq-notification-panel {
          transform-origin: 20px -40px;
        }
      }
      /* الإنكليزية: الجرس على اليمين، فنقطة انطلاق حركة اللوحة من اليمين */
      html[dir="ltr"] .sooq-notification-panel {
        transform-origin: calc(100% - 20px) -44px;
      }

      .sooq-notification-panel.is-closing {
        animation: sooqNotifClose 220ms cubic-bezier(.4,0,1,1) both;
      }

      .sooq-notification-backdrop {
        animation: sooqNotifBackdropIn 220ms ease both;
      }

      .sooq-notification-backdrop.is-closing {
        animation: sooqNotifBackdropOut 220ms ease both;
      }

      @media (prefers-reduced-motion: reduce) {
        .sooq-notification-panel,
        .sooq-notification-panel.is-closing,
        .sooq-notification-backdrop,
        .sooq-notification-backdrop.is-closing {
          animation-duration: 1ms !important;
        }
      }
    `}
  </style>

  {/* شعاع لمعان قوي ومتكرر */}
  <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    <div className="absolute -inset-y-12 left-0 w-[35%] bg-gradient-to-r from-transparent via-white to-transparent opacity-90 blur-sm animate-[premiumShine_2.2s_ease-in-out_infinite]" />
    <div className="absolute inset-0 bg-gradient-to-r from-emerald-200/10 via-transparent to-amber-200/20" />
  </div>

  <div className="flex min-w-0 items-start gap-3">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-gold shadow-sm animate-[premiumGlow_2s_ease-in-out_infinite] sm:h-12 sm:w-12">
      <Star size={24} className="fill-brand-gold/80 animate-[starPulse_1.8s_ease-in-out_infinite]" />
    </span>

    <div className="min-w-0">
      <span className="inline-flex items-center gap-1 rounded-full border border-brand-border bg-white px-2.5 py-1 text-[11px] font-extrabold text-brand sm:text-xs">
        <Star size={12} className="fill-emerald-500 text-emerald-600" />
        باقات Sooq.Sy
      </span>

      <h2 className="mt-1.5 text-sm font-extrabold leading-6 text-gray-900 sm:text-lg">
        ارتقِ بإعلاناتك مع باقات الاشتراك
      </h2>

      <p className="mt-1 text-[11px] leading-5 text-gray-700 sm:text-sm">
        فرص ظهور أكبر وإعلانات مميزة مع الباقة المناسبة لك.
      </p>
    </div>
  </div>

  <button
    type="button"
    onClick={() => navigate("/subscriptions")}
    className="group relative mt-3 flex w-full shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl bg-brand px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition duration-300 hover:bg-brand-dark sm:mt-4 sm:w-auto sm:px-5 sm:py-3 sm:text-sm md:mt-0"
  >
    <span className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-full bg-gradient-to-r from-transparent via-white/60 to-transparent group-hover:translate-x-[300%] group-hover:transition-transform group-hover:duration-700" />
    <Star size={16} className="relative fill-brand-gold text-brand-gold" />
    <span className="relative">استكشف الباقات</span>
  </button>
</section>



)}



<section className="mt-5 sm:mt-8">
  <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-b from-white to-slate-50/70 p-3 shadow-sm sm:rounded-3xl sm:p-6">

    {/* رأس القسم */}
<div className="relative mb-4 flex items-center sm:mb-6">
  <div className="w-full text-right">
    <h2 className="border-s-4 border-brand-gold ps-2.5 text-base font-black tracking-tight text-slate-900 sm:text-xl">
      تصفح حسب التصنيف
    </h2>
    <p className="mt-1 text-[11px] text-slate-500 sm:text-sm">
      اختر القسم المناسب للعثور على ما تبحث عنه
    </p>
  </div>

  <span className="absolute left-0 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700 shadow-sm sm:h-12 sm:w-12 sm:rounded-2xl">
    <Menu size={22} />
  </span>
</div>

    {/* ألوان التصنيفات */}
    {/*
      نسخة الموبايل
    */}
    <div className="sm:hidden">
      <div className="flex gap-2.5 overflow-x-auto pb-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">

        <button
          onClick={() => {
            setSelectedCategory(null);
            setSelectedSubCategory(null);
          }}
          className={`flex min-w-[76px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-3 transition-all duration-200 ${
            selectedCategory === null
              ? "border-emerald-500 bg-emerald-600 text-white shadow-md shadow-emerald-200"
              : "border-slate-200 bg-white text-slate-600 active:bg-emerald-50"
          }`}
        >
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${
            selectedCategory === null
              ? "bg-white/20"
              : "bg-emerald-50 text-emerald-700"
          }`}>
            <Menu size={21} />
          </span>
          <span className="whitespace-nowrap text-[11px] font-extrabold">
            الكل
          </span>
        </button>

        {categories
          .filter((category) => category.parent_id === null)
          .map((category) => {
            const Icon =
              getCategoryIcon(category.name_ar);

            const isActive = selectedCategory === category.id;

            const colorStyles = [
              "bg-brand-light text-brand border-brand-border",
              "bg-brand-cream/70 text-brand-dark border-brand-cream",
            ];

            const colorIndex =
              Math.abs(
                category.name_ar
                  .split("")
                  .reduce((sum, char) => sum + char.charCodeAt(0), 0)
              ) % colorStyles.length;

            return (
              <button
                key={category.id}
                onClick={() => {
                  setSelectedCategory(category.id);
                  setSelectedSubCategory(null);
                }}
                className={`flex min-w-[82px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-3 transition-all duration-200 ${
                  isActive
                    ? "border-emerald-500 bg-emerald-600 text-white shadow-md shadow-emerald-200"
                    : "border-slate-200 bg-white text-slate-700 active:bg-slate-50"
                }`}
              >
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  isActive
                    ? "border-white/20 bg-white/20 text-white"
                    : colorStyles[colorIndex]
                }`}>
                  <Icon size={21} />
                </span>

                <span className="whitespace-nowrap text-[11px] font-extrabold">
                  {category.name_ar}
                </span>
              </button>
            );
          })}
      </div>

      {/* التصنيفات الفرعية للموبايل */}
      {selectedCategory && (
        <div className="mt-2 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3">
          <p className="mb-2 text-[11px] font-black text-emerald-800">
            التصنيفات الفرعية
          </p>

          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              onClick={() => setSelectedSubCategory(null)}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2.5 text-[11px] font-bold transition ${
                selectedSubCategory === null
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                  : "border-white bg-white text-slate-600"
              }`}
            >
              كل التصنيف
            </button>

            {categories
              .filter((sub) => sub.parent_id === selectedCategory)
              .map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => setSelectedSubCategory(sub.id)}
                  className={`shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2.5 text-[11px] font-bold transition ${
                    selectedSubCategory === sub.id
                      ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                      : "border-white bg-white text-slate-600"
                  }`}
                >
                  {sub.name_ar}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>

    {/* نسخة الكمبيوتر */}
    <div className="hidden sm:block">
      <div className="flex gap-3 overflow-x-auto overflow-y-hidden px-1 pb-4 pt-1 [scrollbar-width:thin] [scrollbar-color:#a7f3d0_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-emerald-300">

        <button
          onClick={() => {
            setSelectedCategory(null);
            setSelectedSubCategory(null);
          }}
          className={`flex min-w-[175px] shrink-0 items-center gap-3 rounded-2xl border p-3.5 text-right transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${
            selectedCategory === null
              ? "border-emerald-400 bg-emerald-50 shadow-sm"
              : "border-slate-200 bg-white hover:border-emerald-200"
          }`}
        >
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
            selectedCategory === null
              ? "bg-emerald-600 text-white"
              : "bg-emerald-50 text-emerald-700"
          }`}>
            <Menu size={23} />
          </span>
          <span className={`whitespace-nowrap text-sm font-black ${
            selectedCategory === null ? "text-emerald-800" : "text-slate-800"
          }`}>
            كل الإعلانات
          </span>
        </button>

        {categories
          .filter((category) => category.parent_id === null)
          .map((category) => {
            const Icon =
              getCategoryIcon(category.name_ar);

            const isActive = selectedCategory === category.id;

            const colorStyles = [
              "bg-brand-light text-brand border-brand-border",
              "bg-brand-cream/70 text-brand-dark border-brand-cream",
            ];

            const colorIndex =
              Math.abs(
                category.name_ar
                  .split("")
                  .reduce((sum, char) => sum + char.charCodeAt(0), 0)
              ) % colorStyles.length;

            const subCategories = categories.filter(
              (sub) => sub.parent_id === category.id
            );

            return (
              <button
                key={category.id}
                onClick={() => {
                  setSelectedCategory(category.id);
                  setSelectedSubCategory(null);
                }}
                className={`group flex min-w-[175px] shrink-0 items-center gap-3 rounded-2xl border p-3.5 text-right transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${
                  isActive
                    ? "border-emerald-400 bg-emerald-50 shadow-sm"
                    : "border-slate-200 bg-white hover:border-emerald-200"
                }`}
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${
                  isActive
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : colorStyles[colorIndex]
                }`}>
                  <Icon size={23} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className={`block whitespace-nowrap text-sm font-black ${
                    isActive ? "text-emerald-800" : "text-slate-800"
                  }`}>
                    {category.name_ar}
                  </span>

                  <span className="mt-1.5 block whitespace-nowrap text-[11px] font-medium text-slate-400">
                    {subCategories.length > 0
                      ? `${subCategories.length} تصنيف فرعي`
                      : "تصفح الإعلانات"}
                  </span>
                </span>
              </button>
            );
          })}
      </div>

      {/* التصنيفات الفرعية للكمبيوتر */}
      {selectedCategory && (
        <div className="mt-2 rounded-2xl border border-emerald-100 bg-gradient-to-l from-emerald-50/80 to-white p-3.5">
          <div className="mb-3 flex items-center gap-2 text-xs font-black text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            التصنيفات الفرعية
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin] [scrollbar-color:#a7f3d0_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-emerald-300">
            <button
              onClick={() => setSelectedSubCategory(null)}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-4 py-2.5 text-xs font-bold transition-all ${
                selectedSubCategory === null
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
              }`}
            >
              كل إعلانات التصنيف
            </button>

            {categories
              .filter((sub) => sub.parent_id === selectedCategory)
              .map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => setSelectedSubCategory(sub.id)}
                  className={`shrink-0 whitespace-nowrap rounded-xl border px-4 py-2.5 text-xs font-bold transition-all ${
                    selectedSubCategory === sub.id
                      ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
                  }`}
                >
                  {sub.name_ar}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>

  </div>
</section>



<section className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:mt-7 sm:rounded-3xl sm:p-4">
  <div className="mb-4 flex items-center justify-between gap-2">
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
        <SlidersHorizontal size={18} />
      </div>
      <div className="text-right">
        <h3 className="text-sm font-black text-slate-900 sm:text-base">
          تصفية وترتيب الإعلانات
        </h3>
        <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">
          حدد الموقع والحالة وطريقة عرض النتائج
        </p>
      </div>
    </div>

    {(selectedGovernorate || selectedCity || homeSort !== "newest" ||
      selectedConditions.length !== 2 ||
      !selectedConditions.includes("new") ||
      !selectedConditions.includes("used")) && (
      <button
        type="button"
        onClick={() => {
          setSelectedGovernorate("");
          setSelectedCity("");
          setHomeSort("newest");
          setSelectedConditions(["new", "used"]);
          sessionStorage.setItem(
            "sooq_selected_conditions",
            JSON.stringify(["new", "used"])
          );
        }}
        className="shrink-0 rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-600 transition hover:bg-rose-100 sm:text-xs"
      >
        مسح الكل
      </button>
    )}
  </div>

  {/* المحافظة والمدينة */}
  <div className="grid grid-cols-2 gap-2">
    <div className="min-w-0">
      <label className="mb-1.5 block text-[11px] font-bold text-slate-500">
        المحافظة
      </label>
      <div className="relative">
        <select
          value={selectedGovernorate}
          onChange={(e) => {
            setSelectedGovernorate(e.target.value);
            setSelectedCity("");
          }}
          className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 pl-8 text-[11px] font-bold text-slate-700 outline-none transition hover:bg-emerald-50/60 focus:border-emerald-300 focus:bg-white sm:text-xs"
        >
          <option value="">كل المحافظات</option>
          {governorates.map((governorate) => (
            <option key={governorate.id} value={String(governorate.id)}>
              {governorate.name_ar}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
      </div>
    </div>

    <div className="min-w-0">
      <label className="mb-1.5 block text-[11px] font-bold text-slate-500">
        المدينة
      </label>
      <div className="relative">
        <select
          value={selectedCity}
          onChange={(e) => setSelectedCity(e.target.value)}
          className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 pl-8 text-[11px] font-bold text-slate-700 outline-none transition hover:bg-emerald-50/60 focus:border-emerald-300 focus:bg-white sm:text-xs"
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
        <ChevronDown
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
      </div>
    </div>
  </div>

  {/* حالة الإعلان والترتيب */}
  <div className="mt-3 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0 flex-1">
      <div className="mb-1.5 text-[11px] font-bold text-slate-500">
        حالة الإعلان
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <label
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 transition ${
            selectedConditions.includes("new")
              ? "border-emerald-500 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-200"
          }`}
        >
          <input
            type="checkbox"
            checked={selectedConditions.includes("new")}
            onChange={() => toggleCondition("new")}
            className="h-4 w-4 accent-emerald-600"
          />
          <span className="text-xs font-bold">جديد</span>
        </label>

        <label
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 transition ${
            selectedConditions.includes("used")
              ? "border-emerald-500 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-200"
          }`}
        >
          <input
            type="checkbox"
            checked={selectedConditions.includes("used")}
            onChange={() => toggleCondition("used")}
            className="h-4 w-4 accent-emerald-600"
          />
          <span className="text-xs font-bold">مستعمل</span>
        </label>
      </div>
    </div>

    <div className="min-w-0 flex-1 sm:max-w-[260px]">
      <label className="mb-1.5 block text-[11px] font-bold text-slate-500">
        ترتيب النتائج
      </label>
      <select
        value={homeSort}
        onChange={(e) => setHomeSort(e.target.value as AdSortOption)}
        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-100"
        aria-label="ترتيب الإعلانات في الصفحة الرئيسية"
      >
        <option value="newest">الأحدث أولاً</option>
        {isLoggedIn && (
          <option
            value="nearby"
            disabled={!cities.some(
              (city) =>
                city.id === userCityId &&
                city.latitude != null &&
                city.longitude != null
            )}
          >
            بالقرب مني
          </option>
        )}
        <option value="price_low">الأقل سعراً</option>
        <option value="price_high">الأعلى سعراً</option>
      </select>
    </div>
  </div>
</section>

{/* الإعلانات المميزة */}
<section
  dir="rtl"
  className="featured-premium relative isolate mt-6 overflow-hidden sm:mt-8 rounded-2xl border border-brand-sand bg-gradient-to-bl from-brand-cream/70 via-white to-brand-cream/40 p-3 shadow-sm sm:p-5"
>
  <style>
    {`
      @keyframes goldShine {
        0% { transform: translateX(-180%) skewX(-22deg); opacity: 0; }
        15%, 75% { opacity: .45; }
        100% { transform: translateX(450%) skewX(-22deg); opacity: 0; }
      }

      @keyframes goldGlow {
        0%, 100% {
          box-shadow: 0 1px 5px rgba(245,158,11,.10);
          border-color: rgba(245,158,11,.40);
        }
        50% {
          box-shadow: 0 2px 12px rgba(245,158,11,.20);
          border-color: rgba(217,119,6,.65);
        }
      }

      @keyframes starSparkle {
        from {
          transform: rotate(0deg);
          filter: drop-shadow(0 0 2px rgba(245,158,11,.25));
        }
        to {
          transform: rotate(360deg);
          filter: drop-shadow(0 0 5px rgba(245,158,11,.55));
        }
      }

      @keyframes badgeShine {
        0% { transform: translateX(-160%) skewX(-25deg); }
        100% { transform: translateX(260%) skewX(-25deg); }
      }

      .featured-premium::before {
        content: "";
        position: absolute;
        z-index: -1;
        inset: 0;
        pointer-events: none;
        background: linear-gradient(
          110deg,
          transparent 20%,
          rgba(255,255,255,.55) 45%,
          rgba(255,255,255,.12) 52%,
          transparent 72%
        );
        background-size: 220% 100%;
        animation: goldShine 4s ease-in-out infinite;
      }

      .featured-premium .featured-card {
        animation: goldGlow 4s ease-in-out infinite;
      }

      .featured-premium .featured-badge {
        position: relative;
        overflow: hidden;
      }

      .featured-premium .featured-badge::after {
        content: "";
        position: absolute;
        inset: -20% auto -20% -60%;
        width: 45%;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,.7), transparent);
        animation: badgeShine 3.5s ease-in-out infinite;
      }

      .featured-premium .featured-star {
        display: inline-block;
        animation: starSparkle 2.5s ease-in-out infinite;
      }

      @media (prefers-reduced-motion: reduce) {
        .featured-premium::before,
        .featured-premium .featured-card,
        .featured-premium .featured-badge::after,
        .featured-premium .featured-star {
          animation: none !important;
        }
      }
    `}
  </style>

  <div className="relative z-10 mb-5 flex items-center justify-between gap-3">
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="featured-star text-xl">⭐</span>
        <h2 className="border-s-4 border-brand-gold ps-2.5 text-lg font-black text-brand-dark">
          إعلانات مميزة
        </h2>
        <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900">
          مختارة بعناية
        </span>
      </div>

      <p className="mt-1.5 text-xs text-amber-900 sm:text-sm">
        مجموعة من الإعلانات التي تستحق المشاهدة
      </p>
    </div>

    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
<button
        type="button"
        onClick={() => navigate("/featured-ads")}
        className="shrink-0 rounded-lg border border-amber-400 bg-white/90 px-3 py-2 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-200"
      >
        عرض الكل ←
      </button>
    </div>
  </div>

  {featuredAdsLoading && (
    <p className="relative z-10 py-7 text-center text-sm font-semibold text-amber-900">
      جارٍ تحميل الإعلانات...
    </p>
  )}

  {!featuredAdsLoading && featuredAds.length === 0 && (
    <p className="relative z-10 py-8 text-center text-sm text-amber-900">
      لا توجد إعلانات مميزة حالياً.
    </p>
  )}

  {!featuredAdsLoading && featuredAds.length > 0 && (
    <div className="relative z-10 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible xl:grid-cols-5">
      {sortAds(
        featuredAds
        .filter((ad) => {
          const matchesCategory =
            selectedSubCategory !== null
              ? Number(ad.category_id) === selectedSubCategory
              : selectedCategory === null ||
                Number(ad.category_id) === selectedCategory ||
                categories.some(
                  (sub) =>
                    sub.parent_id === selectedCategory &&
                    sub.id === Number(ad.category_id)
                );

          const matchesCondition = selectedConditions.includes(
            ad.condition as "new" | "used"
          );

          const matchesCity =
            selectedCity !== ""
              ? String(ad.city_id) === selectedCity
              : selectedGovernorate === "" ||
                cities.some(
                  (city) =>
                    String(city.governorate_id) === selectedGovernorate &&
                    city.id === ad.city_id
                );

          const query = searchQuery.trim().toLowerCase();

          const matchesSearch =
            query === "" ||
            ad.title.toLowerCase().includes(query) ||
            ad.description.toLowerCase().includes(query);

          return (
            matchesCategory &&
            matchesSearch &&
            matchesCity &&
            matchesCondition
          );
        }), homeSort, cities, userCityId, exchangeRate)
        .slice(0, 6)
        .map((ad) => (
          <article
            key={ad.id}
            onClick={() => navigate(`/ad/${ad.id}`)}
            className="featured-card group w-[225px] shrink-0 snap-start lg:w-auto cursor-pointer overflow-hidden rounded-xl border border-amber-300 bg-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md sm:w-[245px]"
          >
            <div className="relative h-40 overflow-hidden bg-amber-50">
              {ad.images.length > 0 ? (
                <img
                  src={ad.images[0]}
                  alt={ad.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-amber-400">
                  <Car size={38} />
                </div>
              )}

              <span className="featured-badge absolute right-2 top-2 rounded-md border border-amber-300 bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-900 shadow-sm">
                🔥 عرض يستحق المشاهدة
              </span>

              <button
                type="button"
                aria-label="إضافة للمفضلة"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(ad.id);
                }}
                className="absolute left-2 top-2 rounded-full bg-white/95 p-1.5 text-slate-500 shadow-sm transition-colors hover:text-red-500"
              >
                <Heart
                  size={16}
                  fill={favoriteAdIds.includes(ad.id) ? "currentColor" : "none"}
                  className={favoriteAdIds.includes(ad.id) ? "text-red-500" : ""}
                />
              </button>
            </div>

            <div className="p-3">
              <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-slate-800">
                {ad.title}
              </h3>

              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="text-lg font-black text-emerald-700">
                  {ad.price?.toLocaleString("en-US") ?? "السعر عند التواصل"}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {ad.currency === "USD"
                    ? "دولار"
                    : ad.currency === "SYP"
                      ? "ليرة سورية"
                      : ad.currency}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-amber-100 pt-2.5 text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <MapPin size={12} />
                  {ad.city_name}
                </span>
                <span>
                  {new Date(ad.created_at).toLocaleDateString("ar-SY")}
                </span>
              </div>
            </div>
          </article>
        ))}
    </div>
  )}
</section>

{/* المتاجر المميزة */}
<section
  dir="rtl"
  className="mt-6 overflow-hidden rounded-2xl border border-brand-border bg-white p-3 shadow-sm sm:mt-8 sm:p-5"
>
  <div className="mb-5 flex items-center justify-between gap-3">
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <StoreIcon size={19} />
        </span>
        <h2 className="border-s-4 border-brand-gold ps-2.5 text-lg font-black text-brand-dark">
          متاجر مميزة
        </h2>
        <span className="rounded-lg border border-emerald-200 bg-white/80 px-2 py-1 text-[11px] font-bold text-emerald-800">
          تسوق من المتجر مباشرة
        </span>
      </div>
      <p className="mt-1.5 text-xs text-emerald-800 sm:text-sm">
        اكتشف المتاجر المحلية وتصفح منتجاتها من مكان واحد
      </p>
    </div>

    <button
      type="button"
      onClick={() => navigate("/stores")}
      className="shrink-0 rounded-lg border border-emerald-300 bg-white/90 px-3 py-2 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100"
    >
      كل المتاجر ←
    </button>
  </div>

  {featuredStoresLoading && (
    <p className="py-7 text-center text-sm text-emerald-800">
      جارٍ تحميل المتاجر...
    </p>
  )}

  {!featuredStoresLoading && featuredStores.length === 0 && (
    <div className="rounded-xl border border-dashed border-emerald-300 bg-white/60 py-7 text-center text-sm text-emerald-800">
      ستظهر المتاجر هنا بعد تفعيلها
    </div>
  )}

  {!featuredStoresLoading && featuredStores.length > 0 && (
    <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible xl:grid-cols-5">
      {featuredStores.map((store) => (
        <button
          key={store.id}
          type="button"
          onClick={() => navigate(`/store/${store.id}`)}
          className="group w-[210px] shrink-0 snap-start lg:w-auto overflow-hidden rounded-xl border border-emerald-200/90 bg-white text-right shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md sm:w-[230px]"
        >
          <div
            className="relative h-20 bg-gradient-to-l from-emerald-200 via-teal-100 to-slate-100"
            style={
              store.cover_url
                ? {
                    backgroundImage: `url(${store.cover_url})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            <span className="absolute left-2 top-2 rounded-md bg-white/90 px-2 py-1 text-[11px] font-bold text-emerald-800 shadow-sm">
              متجر
            </span>
          </div>

          <div className="relative px-3 pb-3">
            <div className="relative z-10 -mt-7 mb-2.5 flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-[3px] border-white bg-white shadow-md">
              {store.logo_url ? (
                <img
                  src={store.logo_url}
                  alt={store.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <StoreIcon size={24} className="text-emerald-600" />
              )}
            </div>

            <h3 className="truncate text-sm font-black text-slate-900">
              {store.name}
            </h3>

            <p className="mt-1 truncate text-xs font-bold text-emerald-700">
              {store.business_type}
            </p>

            <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
              <MapPin size={12} />
              <span className="truncate">
                {[store.governorate, store.city].filter(Boolean).join(" - ") ||
                  "الموقع غير محدد"}
              </span>
            </p>

            <span className="mt-3 inline-flex rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
              تصفح المتجر ←
            </span>
          </div>
        </button>
      ))}
    </div>
  )}
</section>

{/* أحدث الإعلانات */}
<section
  className="mt-6 rounded-2xl border border-brand-border bg-white p-3 shadow-sm sm:mt-8 sm:p-5"
  id="ads-section"
  dir="rtl"
>
  <div className="mb-5 flex items-center justify-between gap-3">
    <div>
      <h2 className="border-s-4 border-brand-gold ps-2.5 text-lg font-black text-brand-dark">
        أحدث الإعلانات
      </h2>
      <p className="mt-1 text-xs text-emerald-800 sm:text-sm">
        تصفح أحدث ما أُضيف إلى السوق
      </p>
    </div>

    <button
      type="button"
      onClick={() => navigate("/regular-ads")}
      className="shrink-0 rounded-lg border border-emerald-300 bg-white/80 px-3 py-2 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100"
    >
      عرض الكل ←
    </button>
  </div>

  {adsLoading && (
    <p className="py-7 text-center text-sm text-emerald-800">
      جارٍ تحميل الإعلانات...
    </p>
  )}

  {!adsLoading && filteredLatestAds.length === 0 && (
    <p className="py-8 text-center text-sm text-emerald-800">
      لا توجد إعلانات جديدة حالياً.
    </p>
  )}

  {!adsLoading && filteredLatestAds.length > 0 && (
    <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible xl:grid-cols-5">
      {sortAds(filteredLatestAds, homeSort, cities, userCityId, exchangeRate)
        .slice(0, 8)
        .map((ad) => (
        <article
          key={ad.id}
          onClick={() =>
            navigate(`/ad/${ad.id}`, {
              state: { from: "/" },
            })
          }
          className="group w-[225px] shrink-0 snap-start lg:w-auto cursor-pointer overflow-hidden rounded-2xl border border-brand-border bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md sm:w-[245px]"
        >
          <div className="relative h-40 overflow-hidden bg-emerald-50">
            {ad.images.length > 0 ? (
              <img
                src={ad.images[0]}
                alt={ad.title}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-emerald-50 text-emerald-400">
                <Car size={38} />
              </div>
            )}

            <span className="absolute right-2 top-2 rounded-md border border-brand-border bg-white/90 px-2 py-1 text-[11px] font-bold text-brand-dark backdrop-blur">
              إعلان للبيع
            </span>

            <button
              type="button"
              aria-label="إضافة للمفضلة"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(ad.id);
              }}
              className="absolute left-2 top-2 rounded-full bg-white/95 p-1.5 text-slate-500 shadow-sm transition-colors hover:text-red-500"
            >
              <Heart
                size={16}
                fill={favoriteAdIds.includes(ad.id) ? "currentColor" : "none"}
                className={favoriteAdIds.includes(ad.id) ? "text-red-500" : ""}
              />
            </button>
          </div>

          <div className="p-3">
            <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-slate-800">
              {ad.title}
            </h3>

            <div className="mt-2.5 flex items-baseline gap-1">
              <span className="text-lg font-black text-emerald-700">
                {ad.price?.toLocaleString("en-US") ?? "السعر عند التواصل"}
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {ad.currency === "USD"
                  ? "دولار"
                  : ad.currency === "SYP"
                    ? "ليرة سورية"
                    : ad.currency}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-emerald-100 pt-2.5 text-[11px] text-slate-400">
              <span className="flex items-center gap-1 truncate">
                <MapPin size={12} />
                {ad.city_name}
              </span>
              <span className="shrink-0">
                {new Date(ad.created_at).toLocaleDateString("ar-SY")}
              </span>
            </div>
          </div>
        </article>
      ))}
    </div>
  )}
</section>

{/* أغراض مجانية للتبرع */}
<section
  className="mt-6 rounded-2xl border border-rose-100 bg-gradient-to-bl from-rose-50/60 via-white to-white p-3 shadow-sm sm:mt-8 sm:p-5"
  dir="rtl"
>
  <div className="mb-5 flex items-center justify-between gap-3">
    <div>
      <div className="flex items-center gap-2">
        <Heart
          className="text-rose-500"
          size={21}
          style={{
            animation: "heartbeat 3s ease-in-out infinite",
            transformOrigin: "center",
          }}
        />
        <h2 className="border-s-4 border-brand-gold ps-2.5 text-lg font-black text-rose-950">
          أغراض مجانية للتبرع
        </h2>
      </div>
      <p className="mt-1 text-xs text-rose-800 sm:text-sm">
        خذ ما تحتاجه، وتبرع بما لم تعد بحاجة إليه
      </p>
    </div>

    <button
      type="button"
      onClick={() => navigate("/donations")}
      className="shrink-0 rounded-lg border border-rose-300 bg-white/80 px-3 py-2 text-xs font-bold text-rose-900 transition-colors hover:bg-rose-100"
    >
      عرض الكل ←
    </button>
  </div>

  {donationsLoading && (
    <p className="py-7 text-center text-sm text-rose-800">
      جارٍ تحميل التبرعات...
    </p>
  )}

  {!donationsLoading && donations.length === 0 && (
    <div className="rounded-xl border border-dashed border-rose-200 bg-white/80 py-8 text-center">
      <Heart size={30} className="mx-auto text-rose-300" />
      <p className="mt-2.5 text-sm font-bold text-slate-700">
        لا توجد أغراض متاحة للتبرع حالياً
      </p>
      <p className="mt-1 text-xs text-slate-500">
        كن أول من يشارك غرضاً ليستفيد منه غيره
      </p>
    </div>
  )}

  {!donationsLoading && donations.length > 0 && (
    <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible xl:grid-cols-5">
      {donations.slice(0, 8).map((ad) => (
        <article
          key={ad.id}
          onClick={() => navigate(`/ad/${ad.id}`)}
          className="group w-[225px] shrink-0 snap-start lg:w-auto cursor-pointer overflow-hidden rounded-xl border border-rose-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md sm:w-[245px]"
        >
          <div className="relative h-40 overflow-hidden bg-rose-50">
            {ad.images.length > 0 ? (
              <img
                src={ad.images[0]}
                alt={ad.title}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-rose-50 text-rose-400">
                <Heart size={38} />
              </div>
            )}

            <span className="absolute right-2 top-2 rounded-md border border-rose-200 bg-rose-50/95 px-2 py-1 text-[11px] font-bold text-rose-800">
              ❤️ للتبرع مجاناً
            </span>
          </div>

          <div className="p-3">
            <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-slate-800">
              {ad.title}
            </h3>

            <p className="mt-2.5 text-lg font-black text-rose-600">
              مجاناً ❤️
            </p>

            <div className="mt-3 flex items-center justify-between border-t border-rose-100 pt-2.5 text-[11px] text-slate-400">
              <span className="flex items-center gap-1 truncate">
                <MapPin size={12} />
                {ad.city_name}
              </span>
              <span className="shrink-0">
                {new Date(ad.created_at).toLocaleDateString("ar-SY")}
              </span>
            </div>
          </div>
        </article>
      ))}
    </div>
  )}
</section>


{/* بطاقة نشر إعلان */}
<section className="mt-6 rounded-2xl border border-brand-border bg-white p-5 sm:mt-8 shadow-sm transition-shadow hover:shadow-md md:flex md:items-center md:justify-between md:gap-5 md:p-6">
  <div className="min-w-0">
    <h2 className="border-s-4 border-brand-gold ps-2.5 text-lg font-extrabold text-brand-dark">
      عندك شي حابب تبيعه؟
    </h2>
    <p className="mt-1.5 text-xs leading-6 text-emerald-800 sm:text-sm">
      انشر إعلانك مجاناً ووصل إلى آلاف المهتمين في مختلف المحافظات السورية.
    </p>
  </div>

  {allowNewAds && (
    <button
      onClick={() => navigate("/add-ad")}
      className="mt-4 flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-gold px-5 py-2.5 text-sm font-bold text-brand-dark shadow-sm transition hover:bg-[#EAC500] md:mt-0"
    >
      انشر إعلانك
    </button>
  )}
</section>

{/* بطاقة التبرع */}
<section
  dir="rtl"
  className="mt-4 overflow-hidden rounded-2xl border border-brand-border bg-white p-5 shadow-sm transition-shadow hover:shadow-md md:flex md:items-center md:justify-between md:gap-5 md:p-6"
>
  <div className="min-w-0">
    <div className="mb-2 flex items-center gap-2">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
        <Heart size={17} />
      </span>
      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
        الخير بيجمعنا ❤️
      </span>
    </div>

    <h2 className="border-s-4 border-brand-gold ps-2.5 text-lg font-extrabold text-brand-dark">
      عندك شي حابب تتبرع فيه؟
    </h2>

    <p className="mt-1.5 max-w-xl text-xs leading-6 text-emerald-800 sm:text-sm">
      غرض ما عدت بحاجة إله ممكن يكون سبب فرحة لشخص تاني.
      شارك أغراضك مجاناً وساهم بنشر الخير ومساعدة غيرك.
    </p>
  </div>

  <button
    onClick={() => navigate("/add-ad?type=donation")}
    className="mt-4 flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 md:mt-0"
  >
    <Heart size={17} />
    تبرع الآن
  </button>
</section>

      </main>




<footer className="relative mt-6 overflow-hidden bg-brand-dark px-3 py-4 text-white md:mt-8 md:px-5 md:py-5">
  <div className="pointer-events-none absolute -right-16 -top-16 h-36 w-36 rounded-full bg-emerald-500/10 blur-3xl" />
  <div className="pointer-events-none absolute -bottom-16 -left-16 h-36 w-36 rounded-full bg-emerald-400/10 blur-3xl" />

  <div className="relative mx-auto max-w-6xl">

    {/* الأقسام بجانب بعضها */}
    <div className="grid grid-cols-2 items-center gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-5">

      {/* هوية الموقع */}
      <div className="col-span-2 text-center sm:col-span-1 sm:text-right">
        <h2 className="text-lg font-black tracking-wide text-white">
          {siteName}
        </h2>

        <div className="mx-auto mt-1 h-0.5 w-9 rounded-full bg-brand-gold sm:mr-0" />

        <p className="mt-1 text-[11px] leading-5 text-slate-400">
          السوق السوري للإعلانات المبوبة
          <br />
          مكانك للبيع والشراء والتبرع
        </p>
      </div>

      {/* التواصل */}
      <div className="text-center sm:text-right">
        <h3 className="mb-2 text-xs font-black text-brand-gold">
          تواصل معنا
        </h3>

        <div className="flex flex-col items-center gap-2 sm:items-start">
          {contactEmail && (
            <a
              href={`mailto:${contactEmail}`}
              className="flex max-w-full items-center gap-1.5 text-[11px] text-slate-400 transition hover:text-emerald-400"
            >
              <span className="text-emerald-400">✉</span>
              <span dir="ltr" className="break-all">{contactEmail}</span>
            </a>
          )}

          {contactPhone && (
            <a
              href={`tel:${contactPhone}`}
              className="flex items-center gap-1.5 text-[11px] text-slate-400 transition hover:text-emerald-400"
            >
              <span className="text-emerald-400">☎</span>
              <span dir="ltr">{contactPhone}</span>
            </a>
          )}
        </div>
      </div>

      {/* تحميل التطبيق */}
      <div className="flex flex-col items-center text-center sm:items-start sm:text-right">
        <h3 className="mb-1.5 text-xs font-black text-brand-gold">
          حمّل تطبيق Sooq Sy
        </h3>

        <p className="text-[11px] text-slate-400">
          تابع إعلاناتك بسهولة من موبايلك
        </p>

        <a
          href="https://nemer92.github.io/sooq-sy/app.apk"
          download="Sooq-SY.apk"
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-400 transition hover:bg-emerald-500/20 active:scale-95"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="h-4 w-4"
          >
            <path d="M17.6 9.48 19.44 6.3a.5.5 0 0 0-.86-.5l-1.86 3.22a11.3 11.3 0 0 0-9.44 0L5.42 5.8a.5.5 0 1 0-.86.5L6.4 9.48A10.2 10.2 0 0 0 2 17h20a10.2 10.2 0 0 0-4.4-7.52ZM7.5 13.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm9 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
            <path d="M4 18h16v1a2 2 0 0 1-2 2h-1v2h-2v-2H9v2H7v-2H6a2 2 0 0 1-2-2v-1Z" />
          </svg>
          تحميل التطبيق ↓
        </a>

        <p className="mt-1 text-[11px] text-slate-500">
          متوفر لأجهزة Android بصيغة APK
        </p>
      </div>
    </div>

    {/* الحقوق بسطرين مختصرين */}
    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 text-center">
      <p className="text-[11px] text-slate-500">
        © {new Date().getFullYear()} {siteName} - جميع الحقوق محفوظة
      </p>

      <span className="text-slate-700">•</span>

      <p className="text-[11px] font-medium text-slate-500">
        صنع بكل محبة لخدمة المجتمع السوري ❤️
      </p>
    </div>

  </div>
</footer>




    </div>
  );
}
