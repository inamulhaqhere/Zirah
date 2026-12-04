import Link from "next/link";
import { Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface ListToolbarProps {
  /** Path of the page, used as the form action so the search lands in the URL. */
  action: string;
  /** Current search text. */
  query: string;
  /** Search parameter name; `q` by default. */
  name?: string;
  placeholder?: string;
  /** Every other URL parameter to keep while searching (filters, tab, days). */
  params?: Record<string, string | number | undefined | null>;
  /** Rows shown and rows available, for the "12 of 40" line. */
  count?: { shown: number; total: number };
  /** Link that clears the search while keeping the filters. */
  clearHref?: string;
  /** Buttons or selects that sit beside the search box. */
  children?: ReactNode;
  /** Sticks to the top of the scroll area while the list scrolls. */
  sticky?: boolean;
  className?: string;
}

/**
 * One searchable, filterable row above a list. The search is a real `GET`
 * form, so it works without JavaScript, keeps filters in the URL and can be
 * bookmarked — the same rule the console lists already follow.
 */
export function ListToolbar({
  action,
  query,
  name = "q",
  placeholder = "Search…",
  params = {},
  count,
  clearHref,
  children,
  sticky = true,
  className,
}: ListToolbarProps) {
  const hidden = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "");
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-card border border-line bg-surface/95 p-3 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between",
        sticky && "sticky top-0 z-20",
        className
      )}
    >
      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        <form action={action} method="get" role="search" className="relative flex-1 sm:max-w-sm">
          {hidden.map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={String(value)} />
          ))}
          <label htmlFor={`search-${name}`} className="sr-only">
            {placeholder}
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" strokeWidth={1.75} aria-hidden />
          <input
            id={`search-${name}`}
            type="search"
            name={name}
            defaultValue={query}
            placeholder={placeholder}
            className="h-10 w-full rounded-full border border-line bg-mist/50 pr-9 pl-9 text-sm text-ink placeholder:text-muted focus-visible:border-accent focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          />
          {query && clearHref && (
            <Link href={clearHref} aria-label="Clear search" className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-ink-100 hover:text-ink">
              <X className="size-3.5" strokeWidth={2.25} aria-hidden />
            </Link>
          )}
        </form>
        {children}
      </div>
      {count && (
        <p aria-live="polite" className="shrink-0 text-xs font-medium text-muted tabular-nums">
          Showing <span className="text-ink">{count.shown.toLocaleString("en-US")}</span> of {count.total.toLocaleString("en-US")}
        </p>
      )}
    </div>
  );
}
