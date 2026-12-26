import {
  createContext,
  useContext,
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { setTranslatorLanguage } from "./translator";
import { setLocalePatch } from "./localePatch";

export type Language = "ar" | "en";

const translations = {
  ar: {
    home: "الرئيسية",
    searchPlaceholder: "شو عم تدور عليه؟ ابحث عن أي شيء...",
    notifications: "الإشعارات",
    favorites: "مفضلتي",
    account: "حسابك",
    myAds: "إعلاناتي",
    profile: "الملف الشخصي",
    messages: "رسائلي",
    wallet: "المحفظة",
    createStore: "إنشاء متجر",
    language: "اللغة",
    shareEarnPoints: "شارك التطبيق واربح نقاط",
    allGovernorates: "كل المحافظات",
    allCities: "كل المدن",
    deleteConfirmation: "تأكيد الحذف",
    searchMarket: "ابحث عن أي شيء في السوق...",
    explorePackages: "استكشف الباقات",
    new: "جديد",
    used: "مستعمل",
    loadingProgress: "تقدم التحميل",
    arabic: "العربية",
    english: "English",

    loginFirst: "يرجى تسجيل الدخول أولاً.",
    loginSupport: "يرجى تسجيل الدخول أولاً للتواصل مع خدمة العملاء.",
    loginFavorites: "سجّل الدخول أولاً لاستخدام المفضلة",
    favoriteUpdateError: "تعذر تحديث المفضلة",
    notificationTitle: "الإشعارات",
    notificationSubtitle: "كل جديد يخص حسابك",
    close: "إغلاق",
    deleteAllNotifications: "حذف جميع الإشعارات",
    confirmDeleteAll: "هل أنت متأكد من حذف جميع الإشعارات؟",
    confirmDeleteOne: "هل أنت متأكد من حذف هذا الإشعار؟",
    customerSupport: "خدمة العملاء",
    confirmDelete: "تأكيد الحذف",
    deleting: "جارٍ الحذف...",
    marketDescription: "السوق السوري للإعلانات المبوبة",
    shareInviteTitle: "شارك التطبيق واربح نقاط",
    shareInviteDescription: "ادعُ أصدقاءك واكسب المكافآت",
    shareText: "شارك تطبيق سوق سوريا مع أصدقائك وادعهم للانضمام، واربح النقاط!",
    shareDialogTitle: "مشاركة رابط الدعوة",
    inviteCopied: "تم نسخ رابط الدعوة. يمكنك إرساله لأصدقائك.",
    shareFailed: "تعذرت مشاركة الرابط. حاول مرة أخرى.",
    inviteLoadFailed: "تعذر تحميل رابط الدعوة، حاول مرة أخرى.",
    copyInviteLink: "انسخ رابط الدعوة:",
    followersLoadFailed: "تعذر تحميل قائمة المتابعين. حاول مرة أخرى.",
    loginRequired: "يرجى تسجيل الدخول أولاً.",
    profileLoadFailed: "تعذر تحميل بيانات الحساب.",
    verificationPhoneRequired: "يرجى التأكد من رقم الهاتف المسجل في حسابك قبل طلب التوثيق.",
    verificationPending: "لديك طلب توثيق قيد المراجعة بالفعل.",
    verificationNumberMissing: "لم يتم استلام رقم طلب التوثيق.",
    verificationSubmitted: "تم إرسال طلب توثيق الحساب بنجاح. سيبقى الطلب قيد المراجعة حتى موافقة الإدارة.",
    verificationSubmitFailed: "تعذر إرسال طلب التوثيق. حاول مرة أخرى.",
    driverApplicationSubmitted: "تم إرسال طلب الانضمام كمندوب توصيل بنجاح. سيظهر حساب المندوب بعد مراجعة الإدارة والموافقة.",
    driverApplicationFailed: "تعذر إرسال طلب الانضمام كمندوب توصيل. حاول مرة أخرى.",
    bioTooLong: "النبذة يجب ألا تتجاوز 300 حرف.",
    profileSaved: "تم حفظ معلومات البروفايل بنجاح.",
    profileSaveFailed: "تعذر حفظ معلومات البروفايل.",
    imageFormatInvalid: "يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.",
    imageTooLarge: "حجم الصورة يجب ألا يتجاوز 5 ميغابايت.",
    avatarUpdated: "تم تحديث الصورة الشخصية بنجاح.",
    avatarUploadFailed: "تعذر رفع الصورة الشخصية.",
    locationRequired: "يرجى اختيار المحافظة والمدينة.",
    locationUpdated: "تم تحديث المحافظة والمدينة بنجاح.",
    locationUpdateFailed: "تعذر تحديث المحافظة والمدينة.",
    nameRequired: "يرجى إدخال الاسم.",
    nameUpdated: "تم تحديث الاسم بنجاح.",
    nameUpdateFailed: "تعذر تحديث الاسم.",
    phoneInvalid: "يرجى إدخال رقم موبايل سوري صحيح يبدأ بـ 09.",
    phoneUpdated: "تم تحديث رقم الموبايل بنجاح.",
    phoneUpdateFailed: "تعذر تحديث رقم الموبايل.",
    passwordTooShort: "كلمة المرور يجب أن تتكون من 6 أحرف على الأقل.",
    passwordsMismatch: "كلمتا المرور غير متطابقتين.",
    passwordUpdated: "تم تغيير كلمة المرور بنجاح.",
    passwordUpdateFailed: "تعذر تغيير كلمة المرور.",
    referralCopied: "تم نسخ رابط الدعوة بنجاح.",
    referralCopyFailed: "تعذر نسخ الرابط.",
  },
  en: {
    home: "Home",
    searchPlaceholder: "What are you looking for? Search anything...",
    notifications: "Notifications",
    favorites: "My Favorites",
    account: "Your Account",
    myAds: "My Ads",
    profile: "Profile",
    messages: "Messages",
    wallet: "Wallet",
    createStore: "Create a Store",
    language: "Language",
    shareEarnPoints: "Share the app and earn points",
    allGovernorates: "All Governorates",
    allCities: "All Cities",
    deleteConfirmation: "Confirm Deletion",
    searchMarket: "Search for anything in the marketplace...",
    explorePackages: "Explore Packages",
    new: "New",
    used: "Used",
    loadingProgress: "Loading Progress",
    arabic: "Arabic",
    english: "English",
    loginFirst: "Please log in first.",
    loginSupport: "Please log in first to contact customer support.",
    loginFavorites: "Please log in first to use favorites.",
    favoriteUpdateError: "Could not update favorites.",
    notificationTitle: "Notifications",
    notificationSubtitle: "Latest updates about your account",
    close: "Close",
    deleteAllNotifications: "Delete all notifications",
    confirmDeleteAll: "Are you sure you want to delete all notifications?",
    confirmDeleteOne: "Are you sure you want to delete this notification?",
    customerSupport: "Customer Support",
    confirmDelete: "Confirm Deletion",
    deleting: "Deleting...",
    marketDescription: "Syrian Classifieds Marketplace",
    shareInviteTitle: "Share the App and Earn Points",
    shareInviteDescription: "Invite friends and earn rewards",
    shareText: "Share the Sooq.Sy app with your friends, invite them to join, and earn points!",
    shareDialogTitle: "Share Invitation Link",
    inviteCopied: "Invitation link copied. You can send it to your friends.",
    shareFailed: "Could not share the link. Please try again.",
    inviteLoadFailed: "Could not load the invitation link. Please try again.",
    copyInviteLink: "Copy the invitation link:",
    followersLoadFailed: "Could not load the followers list. Please try again.",
    loginRequired: "Please log in first.",
    profileLoadFailed: "Could not load account information.",
    verificationPhoneRequired: "Please check the phone number registered to your account before requesting verification.",
    verificationPending: "You already have a verification request under review.",
    verificationNumberMissing: "The verification request number was not received.",
    verificationSubmitted: "Your account verification request was submitted successfully. It will remain under review until approved by the administration.",
    verificationSubmitFailed: "Could not submit the verification request. Please try again.",
    driverApplicationSubmitted: "Your delivery driver application was submitted successfully. Your driver account will appear after administrative review and approval.",
    driverApplicationFailed: "Could not submit the delivery driver application. Please try again.",
    bioTooLong: "The bio must not exceed 300 characters.",
    profileSaved: "Profile information saved successfully.",
    profileSaveFailed: "Could not save profile information.",
    imageFormatInvalid: "Please select an image in JPG, PNG, or WEBP format.",
    imageTooLarge: "The image size must not exceed 5 MB.",
    avatarUpdated: "Profile picture updated successfully.",
    avatarUploadFailed: "Could not upload the profile picture.",
    locationRequired: "Please select a governorate and city.",
    locationUpdated: "Governorate and city updated successfully.",
    locationUpdateFailed: "Could not update the governorate and city.",
    nameRequired: "Please enter your name.",
    nameUpdated: "Name updated successfully.",
    nameUpdateFailed: "Could not update the name.",
    phoneInvalid: "Please enter a valid Syrian mobile number starting with 09.",
    phoneUpdated: "Mobile number updated successfully.",
    phoneUpdateFailed: "Could not update the mobile number.",
    passwordTooShort: "The password must contain at least 6 characters.",
    passwordsMismatch: "The passwords do not match.",
    passwordUpdated: "Password changed successfully.",
    passwordUpdateFailed: "Could not change the password.",
    referralCopied: "Invitation link copied successfully.",
    referralCopyFailed: "Could not copy the link.",

  },
} as const;

export type TranslationKey = keyof typeof translations.ar;

type LanguageContextType = {
  language: Language;
  direction: "rtl" | "ltr";
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
};

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

function getInitialLanguage(): Language {
  try {
    return localStorage.getItem("sooq-language") === "en" ? "en" : "ar";
  } catch {
    return "ar";
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const initial = getInitialLanguage();
    setLocalePatch(initial);
    return initial;
  });

  const setLanguage = useCallback((next: Language) => {
    // نفعّل صيغة التواريخ والأرقام قبل إعادة بناء الصفحات
    setLocalePatch(next);
    setLanguageState(next);
  }, []);

  const direction: "rtl" | "ltr" = language === "ar" ? "rtl" : "ltr";

  const t = (key: TranslationKey) => translations[language][key];

  useEffect(() => {
    try {
      localStorage.setItem("sooq-language", language);
    } catch {
      // Continue if local storage is unavailable.
    }

    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.body.dir = direction;

    setTranslatorLanguage(language);
  }, [language, direction]);

  const value = useMemo(
    () => ({ language, direction, setLanguage, t }),
    [language, direction, setLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      <Fragment key={language}>{children}</Fragment>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}






