import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";
import { Sparkline } from "./chart";

/**
 * One figure band for every portal. Student, mentor and admin had grown three
 * shapes of the same idea; this is the single one.
 */
export interface FigureDelta {
  /** Already formatted, e.g. "12%" or "3". */
  value: string;
  direction: "up" | "down" | "flat";
  /** Whether this direction is an improvement. Omit for neutral (grey). */
  good?: boolean;
  /** Comparison period, e.g. "vs last week". */
  period?: string;
}

export interface FigureItem {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  icon?: LucideIcon;
  delta?: FigureDelta | null;
  spark?: { values: number[]; label: string } | null;
  /** Paints the figure in the attention colour (open alerts, overdue work). */
  attention?: boolean;
  href?: string;
}

export interface FigureStripProps {
  items: FigureItem[];
  className?: string;
  /** Screen-reader summary of the band. */
  label?: string;
}

const deltaTone = (delta: FigureDelta) => {
  if (delta.good === undefined) return "text-muted";
  return delta.good ? "text-emerald-700" : "text-amber-700";
};

function DeltaBadge({ delta }: { delta: FigureDelta }) {
  const Icon = delta.direction === "up" ? ArrowUpRight : delta.direction === "down" ? ArrowDownRight : Minus;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums", deltaTone(delta))}>
      <Icon className="size-3" strokeWidth={2.25} aria-hidden />
      {delta.value}
      {delta.period ? <span className="font-normal text-muted">{delta.period}</span> : null}
    </span>
  );
}

export function FigureStrip({ items, className, label = "Key figures" }: FigureStripProps) {
  return (
    <dl aria-label={label} className={cn("grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 sm:gap-x-0", className)}>
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className={cn(
              "min-w-0 sm:border-l sm:border-line sm:px-5",
              index === 0 && "sm:border-l-0 sm:pl-0",
              index === items.length - 1 && "sm:pr-0",
            )}
          >
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.13em] text-muted uppercase">
              {Icon ? <Icon className="size-3.5 shrink-0" strokeWidth={2} aria-hidden /> : null}
              <span className="truncate">{item.label}</span>
            </dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className={cn("desk-figure text-2xl leading-none", item.attention ? "text-amber-700" : "text-ink")}>{item.value}</span>
              {item.note ? <span className="min-w-0 truncate text-xs text-muted">{item.note}</span> : null}
            </dd>
            {item.delta || item.spark ? (
              <div className="mt-1.5 flex items-end gap-2">
                {item.delta ? <DeltaBadge delta={item.delta} /> : null}
                {item.spark ? <Sparkline values={item.spark.values} label={item.spark.label} className="mt-0.5 max-w-24 text-accent" /> : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </dl>
  );
}
