// Language selection for the public site.
//
// The choice is a cookie, not a URL segment: the site is translated on the client from the
// same dictionary, so one URL serves every language and there is nothing to redirect.
// A first-time visitor gets the language of their region (`x-vercel-ip-country`, set by the
// host) or, failing that, of their browser.

export const LOCALES = ["en", "ur"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_COOKIE = "zirah_locale";
export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  ur: "اردو",
};

/** Countries where Urdu is the language a visitor is most likely to read first. */
const URDU_COUNTRIES = new Set(["PK", "AE", "SA", "QA", "KW", "BH", "OM"]);

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "ur";
}

export function localeFromCountry(country: string | null | undefined): Locale | null {
  if (!country) return null;
  return URDU_COUNTRIES.has(country.toUpperCase()) ? "ur" : null;
}

/** Parses an `Accept-Language` header ("ur-PK,ur;q=0.9,en;q=0.8") for a supported primary tag. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const tags = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const weight = q ? Number(q.trim().slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), weight: Number.isFinite(weight) ? weight : 1 };
    })
    .filter((t) => t.tag.length > 0)
    .sort((a, b) => b.weight - a.weight);
  for (const { tag } of tags) {
    const primary = tag.split("-")[0];
    if (isLocale(primary)) return primary;
  }
  return null;
}

/** Cookie first (an explicit choice beats detection), then region, then browser, then English. */
export function resolveLocale(input: {
  cookie?: string | null;
  country?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (isLocale(input.cookie)) return input.cookie;
  return localeFromCountry(input.country) ?? localeFromAcceptLanguage(input.acceptLanguage) ?? DEFAULT_LOCALE;
}

export function dirFor(locale: Locale): "ltr" | "rtl" {
  return locale === "ur" ? "rtl" : "ltr";
}
