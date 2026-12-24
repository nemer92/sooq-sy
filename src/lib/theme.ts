// إدارة المظهر: فاتح / ليلي / تلقائي (حسب الجهاز)

export type ThemeMode = "light" | "dark" | "system";

const STORAGE_KEY = "sooq_theme";
const LIGHT_COLOR = "#0F5B4A";
const DARK_COLOR = "#0C1210";

export function getThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "system" || saved === "light") return saved;
  } catch {
    // التخزين غير متاح
  }

  return "light";
}

function prefersDark() {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches === true;
}

export function isDarkActive(mode: ThemeMode = getThemeMode()) {
  return mode === "dark" || (mode === "system" && prefersDark());
}

export function applyTheme(mode: ThemeMode = getThemeMode()) {
  const dark = isDarkActive(mode);

  document.documentElement.classList.toggle("dark", dark);

  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", dark ? DARK_COLOR : LIGHT_COLOR);
}

export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // نتجاهل
  }

  applyTheme(mode);
}

/** تُستدعى مرة عند بدء التطبيق. */
export function initTheme() {
  applyTheme();

  // عند اختيار «تلقائي» نتابع تغيّر إعداد الجهاز
  window
    .matchMedia?.("(prefers-color-scheme: dark)")
    .addEventListener?.("change", () => {
      if (getThemeMode() === "system") applyTheme("system");
    });
}
