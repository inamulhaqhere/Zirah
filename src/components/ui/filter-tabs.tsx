import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface FilterTabItem {
  /** Value used by the caller to build the href and to detect the active tab. */
  value: string;
  label: ReactNode;
  /** Optional total shown after the label, e.g. how many rows match. */
  count?: number;
}

export interface FilterTabsProps {
  items: FilterTabItem[];
  /** Value of the tab that is currently applied (`""` for "all"). */
  active: string;
  /** Builds the URL for a tab; gets `""` for the "all" tab. */
  href: (value: string) => string;
  /** Accessible name for the tab list, e.g. "Filter by status". */
  label: string;
  className?: string;
}

/**
 * Server-rendered filter pills. Each tab is a real link, so filtering works
 * without JavaScript, survives a refresh and can be opened in a new tab —
 * which matters on a console staff keep open all day.
 */
export function FilterTabs({ items, active, href, label, className }: FilterTabsProps) {
  return (
    <nav aria-label={label} className={cn("-mx-1 overflow-x-auto px-1 pb-1", className)}>
      <ul className="flex min-w-max items-center gap-2">
        {items.map((item) => {
          const isActive = item.value === active;
          return (
            <li key={item.value || "all"}>
              <Link
                href={href(item.value)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors duration-150 motion-reduce:transition-none",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  isActive
                    ? "border-accent bg-accent font-semibold text-accent-fg"
                    : "border-border bg-surface text-text hover:border-accent hover:bg-accent-soft",
                )}
              >
                <span>{item.label}</span>
                {typeof item.count === "number" ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                      isActive ? "bg-accent-fg/20 text-accent-fg" : "bg-surface-2 text-muted",
                    )}
                  >
                    {item.count.toLocaleString("en-US")}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
