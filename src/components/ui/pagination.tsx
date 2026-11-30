"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./cn";

export interface PaginationProps {
  /** Current page, starting at 1. */
  page: number;
  /** Total number of pages. */
  pageCount: number;
  onPageChange: (page: number) => void;
  /** Pages shown on each side of the current page. */
  siblingCount?: number;
  /** Pages always shown at the start and the end. */
  boundaryCount?: number;
  className?: string;
}

type PageItem = number | "gap";

/** e.g. [1, "gap", 4, 5, 6, "gap", 20] */
function pageItems(page: number, pageCount: number, siblingCount: number, boundaryCount: number): PageItem[] {
  const items: PageItem[] = [];
  for (let i = 1; i <= pageCount; i++) {
    const inBoundary = i <= boundaryCount || i > pageCount - boundaryCount;
    const inWindow = i >= page - siblingCount && i <= page + siblingCount;
    const last = items[items.length - 1];
    if (inBoundary || inWindow) items.push(i);
    else if (last !== "gap") items.push("gap");
  }
  return items;
}

const BUTTON =
  "inline-flex size-9 items-center justify-center rounded-full text-sm font-semibold text-ink-700 transition-colors hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-40";

/** Page buttons with previous/next controls; renders nothing for a single page. */
export function Pagination({
  page,
  pageCount,
  onPageChange,
  siblingCount = 1,
  boundaryCount = 1,
  className,
}: PaginationProps) {
  if (pageCount <= 1) return null;

  const items = pageItems(page, pageCount, siblingCount, boundaryCount);

  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center gap-1", className)}>
      <button
        type="button"
        className={cn(BUTTON, "border border-line")}
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
      </button>

      <p className="px-2 text-sm text-muted sm:hidden">
        Page <span className="font-semibold text-ink">{page}</span> of {pageCount}
      </p>

      {items.map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="hidden size-9 items-center justify-center text-muted sm:inline-flex" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={cn(
              BUTTON,
              "hidden sm:inline-flex",
              item === page ? "bg-ink text-white hover:bg-ink hover:text-white" : "hover:text-ink"
            )}
            onClick={() => onPageChange(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? "page" : undefined}
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        className={cn(BUTTON, "border border-line")}
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pageCount}
        aria-label="Next page"
      >
        <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden />
      </button>
    </nav>
  );
}
