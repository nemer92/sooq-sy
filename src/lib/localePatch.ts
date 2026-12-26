// عند اختيار الإنكليزية: نعرض التواريخ والأرقام بصيغة إنكليزية بدل العربية (ar-SY / ar).

type Locales = string | string[] | undefined;

const originals = {
  dateLocaleString: Date.prototype.toLocaleString,
  dateLocaleDateString: Date.prototype.toLocaleDateString,
  dateLocaleTimeString: Date.prototype.toLocaleTimeString,
  numberLocaleString: Number.prototype.toLocaleString,
};

let patched = false;

function mapLocale(locales: Locales, fallback: string): Locales {
  if (typeof locales === "string") {
    return locales.toLowerCase().startsWith("ar") ? fallback : locales;
  }

  if (Array.isArray(locales)) {
    return locales.map((locale) =>
      locale.toLowerCase().startsWith("ar") ? fallback : locale
    );
  }

  return locales;
}

export function setLocalePatch(language: "ar" | "en") {
  if (language === "en" && !patched) {
    patched = true;

    Date.prototype.toLocaleString = function (locales?: Locales, options?: Intl.DateTimeFormatOptions) {
      return originals.dateLocaleString.call(this, mapLocale(locales, "en-GB"), options);
    };

    Date.prototype.toLocaleDateString = function (locales?: Locales, options?: Intl.DateTimeFormatOptions) {
      return originals.dateLocaleDateString.call(this, mapLocale(locales, "en-GB"), options);
    };

    Date.prototype.toLocaleTimeString = function (locales?: Locales, options?: Intl.DateTimeFormatOptions) {
      return originals.dateLocaleTimeString.call(this, mapLocale(locales, "en-GB"), options);
    };

    Number.prototype.toLocaleString = function (locales?: Locales, options?: Intl.NumberFormatOptions) {
      return originals.numberLocaleString.call(this, mapLocale(locales, "en-US"), options);
    };
  }

  if (language === "ar" && patched) {
    patched = false;

    Date.prototype.toLocaleString = originals.dateLocaleString;
    Date.prototype.toLocaleDateString = originals.dateLocaleDateString;
    Date.prototype.toLocaleTimeString = originals.dateLocaleTimeString;
    Number.prototype.toLocaleString = originals.numberLocaleString;
  }
}
