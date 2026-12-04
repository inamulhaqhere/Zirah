import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState, Table, TBody, TD, TH, THead, TR, cn, type EmptyStateProps } from "@/components/ui";
import { Sparkline } from "@/components/ui/chart";

export type SortDirection = "asc" | "desc";

export interface Column<T> {
  /** Stable key for React and the header cells. */
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Cell classes on desktop (e.g. `w-40 whitespace-nowrap`). */
  className?: string;
  /** Left out of the stacked cards shown below the `md` breakpoint. */
  hideOnMobile?: boolean;
  /** Renders the header as a sort link. Needs `sort` on the table. */
  sortable?: boolean;
  /** Alignment of the desktop cell and header. */
  align?: "left" | "right";
  /**
   * Optional series drawn as a sparkline under the cell (desktop and tablet).
   * Turns a number into a direction without adding a column.
   */
  trend?: (row: T) => { values: number[]; label: string } | null;
  /** Caps the cell width and ellipsises long text, with the full value as a tooltip. */
  truncate?: boolean;
}

export interface TableSort {
  /** Column key currently sorted on. */
  column: string;
  dir: SortDirection;
  /** Builds the URL that sorts by `column` in `dir`. */
  href: (column: string, dir: SortDirection) => string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: readonly T[];
  rowKey: (row: T, index: number) => string;
  /** Accessible name of the table (visually hidden). */
  caption: string;
  /** Shown when there are no rows. */
  empty?: EmptyStateProps;
  /** Title of each mobile card; defaults to the first column. */
  mobileTitle?: (row: T) => ReactNode;
  /** Current sort, so headers can show the arrow and link to the next order. */
  sort?: TableSort;
  /** Off for tables inside a fixed-height card that already scrolls. */
  stickyHeader?: boolean;
  /** Keeps the first column visible while the table scrolls sideways. */
  pinFirstColumn?: boolean;
  /** Alternating row tint, for wide tables where the eye loses the row. */
  zebra?: boolean;
  /** Tighter rows, so more of a long list fits on one screen. */
  density?: "comfortable" | "compact";
  /**
   * Totals under the table, one entry per column key. Values align with their
   * column, so a money column adds up without a second table.
   */
  totals?: { label: string; values: Record<string, ReactNode> };
}

/**
 * Table on tablet and desktop, one stacked card per row on phones.
 * Headers repeat as labels on mobile so no information is lost.
 *
 * Sorting is done by the page (server-side), so each sortable header is a
 * real link — the order survives refresh, sharing and back/forward.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  empty,
  mobileTitle,
  sort,
  stickyHeader = true,
  pinFirstColumn = true,
  zebra = false,
  density = "comfortable",
  totals,
}: DataTableProps<T>) {
  if (rows.length === 0) return <EmptyState {...(empty ?? { title: "Nothing here yet" })} />;

  const mobileColumns = columns.filter((column) => !column.hideOnMobile);
  const title = mobileTitle ?? (columns.length > 0 ? columns[0].cell : undefined);

  return (
    <>
      <div className="hidden md:block">
        <Table
          caption={caption}
          stickyHeader={stickyHeader}
          pinFirstColumn={pinFirstColumn}
          className={cn(
            density === "compact" && "[&_td]:py-2 [&_th]:h-9 [&_td]:text-[13px]",
            zebra && "[&_tbody_tr:nth-child(even)]:bg-mist/50 [&_tbody_tr:hover]:bg-mist"
          )}
        >
          <THead>
            <TR>
              {columns.map((column) => {
                const activeSort = sort && column.sortable ? sort : undefined;
                const isActive = activeSort !== undefined && activeSort.column === column.key;
                const nextDir: SortDirection = isActive && activeSort.dir === "asc" ? "desc" : "asc";
                return (
                  <TH
                    key={column.key}
                    scope="col"
                    className={cn(column.className, column.align === "right" && "text-right")}
                    aria-sort={
                      activeSort
                        ? isActive
                          ? activeSort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                        : undefined
                    }
                  >
                    {activeSort ? (
                      <Link
                        href={activeSort.href(column.key, isActive ? nextDir : "asc")}
                        className="group -mx-1 inline-flex min-h-11 items-center gap-1 rounded px-1 uppercase transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <span>{column.header}</span>
                        {isActive ? (
                          activeSort.dir === "asc" ? (
                            <ArrowUp aria-hidden className="size-3.5 text-accent" strokeWidth={2.25} />
                          ) : (
                            <ArrowDown aria-hidden className="size-3.5 text-accent" strokeWidth={2.25} />
                          )
                        ) : (
                          <ChevronsUpDown
                            aria-hidden
                            className="size-3.5 opacity-40 group-hover:opacity-80"
                            strokeWidth={2}
                          />
                        )}
                      </Link>
                    ) : (
                      column.header
                    )}
                  </TH>
                );
              })}
            </TR>
          </THead>
          <TBody>
            {rows.map((row, index) => (
              <TR key={rowKey(row, index)}>
                {columns.map((column) => {
                  const trend = column.trend?.(row);
                  return (
                    <TD
                      key={column.key}
                      className={cn(column.className, column.align === "right" && "text-right", column.truncate && "max-w-[22rem] truncate")}
                    >
                      {column.cell(row)}
                      {trend && trend.values.length > 1 ? (
                        <Sparkline
                          values={trend.values}
                          label={trend.label}
                          className={cn("mt-1.5 h-6 w-24 text-accent/80", column.align === "right" && "ml-auto")}
                          showEnds={false}
                        />
                      ) : null}
                    </TD>
                  );
                })}
              </TR>
            ))}
          </TBody>
          {totals && (
            <tfoot className="bg-mist/70">
              <tr className="border-t border-line">
                {columns.map((column, index) => (
                  <th
                    key={column.key}
                    scope="row"
                    className={cn(
                      "h-11 px-4 align-middle text-xs font-semibold text-ink-600 whitespace-nowrap",
                      column.align === "right" ? "text-right" : "text-left"
                    )}
                  >
                    {index === 0 ? totals.label : (totals.values[column.key] ?? null)}
                  </th>
                ))}
              </tr>
            </tfoot>
          )}
        </Table>
      </div>

      <ul className="divide-y divide-line rounded-card border border-line bg-surface shadow-soft md:hidden">
        {rows.map((row, index) => (
          <li key={rowKey(row, index)} className="px-4 py-4">
            {title && <p className="font-semibold text-text">{title(row)}</p>}
            <dl className="mt-3 flex flex-col gap-2">
              {mobileColumns.slice(title ? 1 : 0).map((column) => (
                <div key={column.key} className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-xs font-semibold tracking-wider text-muted uppercase">{column.header}</dt>
                  <dd className="min-w-0 text-right text-sm text-text [&_a]:whitespace-nowrap">{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
