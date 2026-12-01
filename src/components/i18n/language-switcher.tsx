"use client";

import { Languages } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { useLocale } from "@/components/i18n/locale-provider";
import { LOCALE_NAMES, LOCALES } from "@/lib/i18n/locale";

/** Two-state language switch. The choice is remembered in a cookie, not in the URL. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useLocale();
  const next = LOCALES.find((l) => l !== locale) ?? "en";

  return (
    <button
      type="button"
      onClick={() => setLocale(next)}
      aria-label={t("Change language")}
      lang={next}
      className={cn(
        "inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-700 transition-colors hover:bg-white/80 hover:text-red focus-visible:outline-offset-2",
        className,
      )}
    >
      <Languages className="size-4" strokeWidth={1.75} aria-hidden />
      <span aria-hidden>{LOCALE_NAMES[next]}</span>
    </button>
  );
}
