"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE, dirFor, isLocale, type Locale } from "@/lib/i18n/locale";
import { translate } from "@/lib/i18n/dictionary";

type LocaleContextValue = {
  locale: Locale;
  dir: "ltr" | "rtl";
  /** Replaces the English string with its translation for the active locale. */
  t: (text: string) => string;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  dir: "ltr",
  t: (text) => text,
  setLocale: () => {},
});

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Reads the language cookie set by the proxy (region or browser language on a first visit)
 * and exposes the dictionary. The server always renders English, so the switch happens in
 * an effect after mount: no hydration mismatch, and a `dir="rtl"` page for Urdu.
 */
/**
 * Only the public website is translated. The admin console and the student portal are
 * staff/student tools written in English, so a region cookie must never flip them to
 * right-to-left — that alone would mirror every form and misplace punctuation.
 */
const NON_LOCALISED_PREFIXES = ["/admin", "/portal", "/login", "/register", "/forgot-password", "/reset-password", "/setup", "/verify", "/forbidden"];

export function isLocalisedPath(pathname: string | null): boolean {
  if (!pathname) return true;
  return !NON_LOCALISED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const cookie = readCookie(LOCALE_COOKIE);
    if (isLocale(cookie)) setStored(cookie);
  }, []);

  // The document language is set here rather than from a hook: this provider wraps every
  // route, and `usePathname()` would force each cached page to stream behind a Suspense
  // boundary. Effect-time `window.location` answers the same question without that cost.
  useEffect(() => {
    const localised = isLocalisedPath(window.location.pathname);
    const root = document.documentElement;
    root.lang = localised ? stored : "en";
    root.dir = localised ? dirFor(stored) : "ltr";
  }, [stored]);

  const setLocale = useCallback((next: Locale) => {
    writeCookie(LOCALE_COOKIE, next);
    setStored(next);
  }, []);

  // The document language is set here rather than from the path hook: the hook would force
  // every cached page to stream behind a Suspense boundary.
  const localised = useState(() => (typeof window === "undefined" ? true : isLocalisedPath(window.location.pathname)))[0];
  const locale: Locale = localised ? stored : DEFAULT_LOCALE;

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, dir: dirFor(locale), t: (text: string) => translate(locale, text), setLocale }),
    [locale, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
