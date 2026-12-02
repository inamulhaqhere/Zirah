"use client";

import { Moon, Sun, Sunrise } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "./cn";

type Theme = "light" | "sepia" | "dark";

/** Must match the key read by `ThemeScript`. */
const STORAGE_KEY = "zirah-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

const THEMES: Array<{ id: Theme; label: string; Icon: typeof Sun }> = [
  { id: "light", label: "Light theme", Icon: Sun },
  { id: "sepia", label: "Sepia theme", Icon: Sunrise },
  { id: "dark", label: "Dark theme", Icon: Moon },
];

function isTheme(value: string | null | undefined): value is Theme {
  return value === "light" || value === "sepia" || value === "dark";
}

function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    // Safari private mode: storage is unavailable, so behave as unset.
    return null;
  }
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme === "dark" ? "dark" : "light";
}

function currentTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : "light";
}

export interface ThemeToggleProps {
  className?: string;
}

/**
 * Three-way theme switch: light paper, sepia reading mode and dark.
 * Segments are real buttons carrying `aria-pressed`, so the current theme is
 * announced instead of being conveyed by the icon alone. Icons mount after the
 * first paint so server and client markup agree; the empty hit areas reserve
 * the width so the header never shifts.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(currentTheme());

    // Follow the OS live while the visitor has not picked a theme themselves.
    const query = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (readStoredTheme() !== null) return;
      const next: Theme = event.matches ? "dark" : "light";
      applyTheme(next);
      setTheme(next);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const choose = (next: Theme) => {
    applyTheme(next);
    setTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage is best-effort: the theme still applies for this page.
    }
  };

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full border border-line bg-white/60 p-0.5",
        className
      )}
    >
      {THEMES.map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => choose(id)}
            aria-label={label}
            aria-pressed={active}
            title={label}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-full transition-colors",
              active ? "bg-ink text-white" : "text-ink-500 hover:bg-mist hover:text-ink"
            )}
          >
            {theme === null ? <span aria-hidden className="size-4" /> : <Icon className="size-4" strokeWidth={1.9} aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
