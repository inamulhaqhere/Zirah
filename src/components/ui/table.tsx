import type { HTMLAttributes, TableHTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "./cn";

export interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  /** Wraps the table in a horizontally scrollable, bordered container. */
  responsive?: boolean;
  /** Accessible name for the table (visually hidden caption). */
  caption?: string;
  /** Classes for the scroll wrapper. */
  wrapperClassName?: string;
  /**
   * Keeps the header visible while the body scrolls. Turns the wrapper into a
   * bounded scroll area (70vh) so long console lists stay readable.
   */
  stickyHeader?: boolean;
  /**
   * Keeps the first column in place while the rest scrolls sideways, so a name
   * stays readable on a phone-width table.
   */
  pinFirstColumn?: boolean;
}

export function Table({
  className,
  responsive = true,
  caption,
  wrapperClassName,
  stickyHeader = false,
  pinFirstColumn = false,
  children,
  ...props
}: TableProps) {
  const table = (
    <table className={cn("w-full border-collapse text-left text-sm", className)} {...props}>
      {caption && <caption className="sr-only">{caption}</caption>}
      {children}
    </table>
  );

  if (!responsive) return table;

  return (
    <div
      className={cn(
        "table-scroll w-full overflow-x-auto rounded-card border border-line bg-surface shadow-soft [&_table]:mb-0",
        pinFirstColumn && "table-pin",
        stickyHeader &&
          "max-h-[70vh] overflow-y-auto [&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-surface-2",
        wrapperClassName
      )}
    >
      {table}
    </div>
  );
}

export function THead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("bg-mist/70 [&_tr]:border-b [&_tr]:border-line [&_tr]:hover:bg-transparent [&_th]:border-b-0", className)}
      {...props}
    />
  );
}

export function TBody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("[&_tr]:border-t [&_tr]:border-line [&_tr:last-child]:border-b-0", className)} {...props} />;
}

/** Table row: top border and a subtle hover background. */
export function TR({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn("transition-colors hover:bg-mist/60", className)} {...props} />;
}

export function TH({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "h-11 px-4 text-left align-middle text-xs font-semibold tracking-wider text-muted uppercase whitespace-nowrap",
        className
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3 align-middle text-sm text-ink", className)} {...props} />;
}
