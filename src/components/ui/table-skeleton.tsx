import { cn } from "./cn";
import { Skeleton } from "./skeleton";

export interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
  /** Column width rhythm; defaults to an even split. */
  widths?: string[];
}

/**
 * Loading shape for a list: header rule, then rows with the same height as a
 * settled row, so the page does not jump when data lands.
 */
export function TableSkeleton({ rows = 6, columns = 4, className, widths }: TableSkeletonProps) {
  return (
    <div aria-hidden className={cn("overflow-hidden", className)}>
      <div className="flex gap-4 border-b border-line pb-3">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className={cn("h-3 rounded-full", widths?.[index] ?? "flex-1")} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="flex items-center gap-4 border-b border-line py-4 last:border-b-0">
          {Array.from({ length: columns }).map((_, column) => (
            <Skeleton
              key={column}
              className={cn("h-4 rounded-full", widths?.[column] ?? "flex-1", column === 0 && "h-5")}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export interface ListSkeletonProps {
  /** Renders the eyebrow, title and description placeholders. */
  header?: boolean;
  className?: string;
}

/** Whole-page loading state for a portal route. */
export function ListSkeleton({ header = true, className }: ListSkeletonProps) {  return (
    <div className={cn("flex flex-col gap-6", className)}>
      {header ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-2.5 w-24 rounded-full" />
          <Skeleton className="h-8 w-72 max-w-full rounded-control" />
          <Skeleton className="h-3.5 w-96 max-w-full rounded-full" />
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-2.5 w-20 rounded-full" />
            <Skeleton className="h-6 w-12 rounded-control" />
          </div>
        ))}
      </div>
      <TableSkeleton rows={5} columns={3} widths={["w-40", "flex-1", "w-24"]} />
    </div>
  );
}
