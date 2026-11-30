import type { ReactNode } from "react";
import { EmptyState, Table, TBody, TD, TH, THead, TR, type EmptyStateProps } from "@/components/ui";

export interface Column<T> {
  /** Stable key for React and the header cells. */
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Cell classes on desktop (e.g. `w-40 whitespace-nowrap`). */
  className?: string;
  /** Left out of the stacked cards shown below the `md` breakpoint. */
  hideOnMobile?: boolean;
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
}

/**
 * Table on tablet and desktop, one stacked card per row on phones.
 * Headers repeat as labels on mobile so no information is lost.
 */
export function DataTable<T>({ columns, rows, rowKey, caption, empty, mobileTitle }: DataTableProps<T>) {
  if (rows.length === 0) return <EmptyState {...(empty ?? { title: "Nothing here yet" })} />;

  const mobileColumns = columns.filter((column) => !column.hideOnMobile);
  const title = mobileTitle ?? (columns.length > 0 ? columns[0].cell : undefined);

  return (
    <>
      <div className="hidden md:block">
        <Table caption={caption}>
          <THead>
            <TR>
              {columns.map((column) => (
                <TH key={column.key} scope="col" className={column.className}>
                  {column.header}
                </TH>
              ))}
            </TR>
          </THead>
          <TBody>
            {rows.map((row, index) => (
              <TR key={rowKey(row, index)}>
                {columns.map((column) => (
                  <TD key={column.key} className={column.className}>
                    {column.cell(row)}
                  </TD>
                ))}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>

      <ul className="divide-y divide-line rounded-card border border-line bg-white shadow-soft md:hidden">
        {rows.map((row, index) => (
          <li key={rowKey(row, index)} className="px-4 py-4">
            {title && <p className="font-semibold text-ink">{title(row)}</p>}
            <dl className="mt-3 flex flex-col gap-2">
              {mobileColumns.slice(title ? 1 : 0).map((column) => (
                <div key={column.key} className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-xs font-semibold tracking-wider text-muted uppercase">{column.header}</dt>
                  <dd className="min-w-0 text-right text-sm text-ink [&_a]:whitespace-nowrap">{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
