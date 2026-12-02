"use client";

import { Monitor, Moon, Sun, Sunrise } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "./cn";

type Theme = "light" | "sepia" | "dark";
type Mode = Theme | "system";

/** Must match the key read by `ThemeScript`. */
const STORAGE_KEY = "zirah-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

const MODES: Array<{ id: Mode; label: string; Icon: typeof Sun }> = [
  { id: "system", label: "System theme", Icon: Monitor },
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

function systemTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme === "dark" ? "dark" : "light";
}

function currentMode(): Mode {
  if (readStoredTheme() === null) return "system";
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : "light";
}

export interface ThemeToggleProps {
  className?: string;
}

/**
 * Four-way switch: follow the system, light paper, sepia reading mode or dark.
 * "System" clears the stored choice so the OS preference wins and keeps
 * following it live. Segments are real buttons carrying `aria-pressed`.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const [mode, setMode] = useState<Mode | null>(null);

  useEffect(() => {
    setMode(currentMode());

    const query = window.matchMedia(DARK_QUERY);
    const onChange = () => {
      if (readStoredTheme() !== null) return;
      applyTheme(systemTheme());
      setMode("system");
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const choose = (next: Mode) => {
    if (next === "system") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* storage is best-effort */
      }
      applyTheme(systemTheme());
      setMode("system");
      return;
    }
    applyTheme(next);
    setMode(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage is best-effort */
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
      {MODES.map(({ id, label, Icon }) => {
        const active = mode === id;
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
            {mode === null ? <Sun className="size-4 opacity-60" strokeWidth={1.9} aria-hidden /> : <Icon className="size-4" strokeWidth={1.9} aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
