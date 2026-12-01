import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./cn";

export interface PaginationLinksProps {
  /** Current page, starting at 1. */
  page: number;
  pageCount: number;
  /** Builds the URL for a page number. */
  href: (page: number) => string;
  /** Optional total row count, shown as "x of y". */
  total?: number;
  pageSize?: number;
  className?: string;
}

/** Page numbers to render, with `null` marking a collapsed gap. */
function pageItems(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const items: (number | null)[] = [1];
  const start = Math.max(2, Math.min(page - 1, pageCount - 4));
  const end = Math.min(pageCount - 1, Math.max(page + 1, 5));
  if (start > 2) items.push(null);
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < pageCount - 1) items.push(null);
  items.push(pageCount);
  return items;
}

const PAGE_LINK =
  "inline-flex size-11 items-center justify-center rounded-control border border-border bg-surface text-sm font-medium text-text tabular-nums transition-colors duration-150 hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none";

/**
 * Server-rendered pagination: every page is a real link so a filtered, sorted
 * console view can be bookmarked, refreshed or opened in a new tab.
 */
export function PaginationLinks({ page, pageCount, href, total, pageSize, className }: PaginationLinksProps) {
  if (pageCount <= 1) return null;
  const current = Math.min(Math.max(page, 1), pageCount);

  return (
    <nav
      aria-label="Pagination"
      className={cn("mt-5 flex flex-wrap items-center justify-between gap-3", className)}
    >
      {typeof total === "number" && pageSize ? (
        <p className="text-sm text-muted tabular-nums">
          {(current - 1) * pageSize + 1}–{Math.min(current * pageSize, total)} of {total.toLocaleString("en-US")}
        </p>
      ) : (
        <span />
      )}

      <ul className="flex items-center gap-1">
        <li>
          {current > 1 ? (
            <Link href={href(current - 1)} aria-label="Previous page" className={PAGE_LINK}>
              <ChevronLeft aria-hidden className="size-4" />
            </Link>
          ) : (
            <span aria-hidden className={cn(PAGE_LINK, "cursor-not-allowed opacity-40")}>
              <ChevronLeft className="size-4" />
            </span>
          )}
        </li>

        {pageItems(current, pageCount).map((item, index) =>
          item === null ? (
            <li key={`gap-${index}`} aria-hidden className="px-1 text-sm text-muted">
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                href={href(item)}
                aria-current={item === current ? "page" : undefined}
                aria-label={`Page ${item}`}
                className={cn(
                  PAGE_LINK,
                  item === current && "border-accent bg-accent font-semibold text-accent-fg hover:bg-accent",
                )}
              >
                {item}
              </Link>
            </li>
          ),
        )}

        <li>
          {current < pageCount ? (
            <Link href={href(current + 1)} aria-label="Next page" className={PAGE_LINK}>
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          ) : (
            <span aria-hidden className={cn(PAGE_LINK, "cursor-not-allowed opacity-40")}>
              <ChevronRight className="size-4" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
