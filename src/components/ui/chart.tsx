import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Dependency-free chart primitives.
 *
 * They are server components and draw with `currentColor`, so a chart takes the
 * colour of the surface it sits on and themes (light, sepia, dark) for free.
 * Every chart carries a text alternative: either visible labels (BarList) or an
 * accessible name that repeats the numbers (Sparkline, ColumnTrend, Donut).
 */

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function seriesBounds(values: number[]) {
  const clean = values.filter((value) => Number.isFinite(value));
  if (clean.length === 0) return { min: 0, max: 1 };
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  return max === min ? { min: min - 1, max: min + 1 } : { min, max };
}

export interface SparklineProps {
  /** Raw series; scaled to its own range. */
  values: number[];
  /** Accessible description, e.g. "Attendance over the last 8 weeks". */
  label: string;
  className?: string;
  /** Draws a faint baseline and last-point dot. */
  showEnds?: boolean;
}

export function Sparkline({ values, label, className, showEnds = true }: SparklineProps) {
  const clean = values.filter((value) => Number.isFinite(value));
  if (clean.length < 2) return null;

  const width = 100;
  const height = 28;
  const pad = 3;
  const { min, max } = seriesBounds(clean);
  const step = (width - pad * 2) / (clean.length - 1);
  const points = clean.map((value, index) => {
    const x = pad + index * step;
    const y = height - pad - clamp01((value - min) / (max - min)) * (height - pad * 2);
    return { x, y };
  });
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const area = `${line} L${points[points.length - 1].x.toFixed(1)} ${height} L${points[0].x.toFixed(1)} ${height} Z`;
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="none"
      className={cn("h-7 w-full overflow-visible", className)}
      fill="none"
    >
      <path d={area} className="fill-current opacity-[0.08]" />
      <path d={line} stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {showEnds ? <circle cx={last.x} cy={last.y} r={2} className="fill-current" /> : null}
    </svg>
  );
}

export interface ChartFrameProps {
  /** Accessible name of the chart; also the caption of the printed table. */
  label: string;
  /** `ready` draws the chart; the others draw a placeholder of the same height. */
  state?: "ready" | "loading" | "empty" | "error";
  /** Height of the placeholder, matched to the chart it stands in for. */
  height?: number;
  /** Text for the empty and error states. */
  message?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * The three states every chart needs and none of them had: a skeleton of the
 * right size while data loads, a line of text when there is nothing to draw,
 * and a reason when the query failed. Same height in all four states, so the
 * page does not jump when the data arrives.
 */
export function ChartFrame({ label, state = "ready", height = 128, message, className, children }: ChartFrameProps) {
  if (state === "ready") return <>{children}</>;
  if (state === "loading") {
    return (
      <div aria-busy="true" aria-label={`${label}: loading`} className={cn("flex items-end gap-2", className)} style={{ height }}>
        {[0.4, 0.7, 0.55, 0.9, 0.65, 0.8, 0.5].map((scale, index) => (
          <span
            key={index}
            className="flex-1 animate-pulse rounded-t-[4px] bg-ink/[0.07]"
            style={{ height: `${Math.round(scale * 100)}%`, animationDelay: `${index * 60}ms` }}
          />
        ))}
      </div>
    );
  }
  const text = message ?? (state === "error" ? "This chart could not load." : "No data to plot yet.");
  return (
    <div
      role={state === "error" ? "alert" : undefined}
      className={cn(
        "flex flex-col items-center justify-center gap-1 rounded-card border border-dashed border-line px-4 text-center",
        state === "error" ? "text-red-700" : "text-muted",
        className
      )}
      style={{ height }}
    >
      <span className="text-sm font-medium">{text}</span>
      <span className="text-xs opacity-80">{label}</span>
    </div>
  );
}

/**
 * The same numbers as a real table. Hidden on screen, shown when printed, so a
 * chart on paper keeps its data instead of printing as grey blocks.
 */
export function ChartTable({ items, label, suffix = "" }: { items: ChartDatum[]; label: string; suffix?: string }) {
  if (items.length === 0) return null;
  return (
    <table className="chart-print-table w-full border-collapse text-left">
      <caption className="pb-2 text-left text-sm font-semibold">{label}</caption>
      <thead>
        <tr>
          <th scope="col" className="border-b border-line py-1 pr-4">Item</th>
          <th scope="col" className="border-b border-line py-1 text-right">Value</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.label}>
            <td className="border-b border-line py-1 pr-4">{item.label}</td>
            <td className="border-b border-line py-1 text-right tabular-nums">
              {item.value.toLocaleString()}
              {item.suffix ?? suffix}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface ChartDatum {
  label: string;
  value: number;
  /** Short suffix shown after the value, e.g. "%". */
  suffix?: string;
  hint?: string;
}

export interface BarListProps {
  items: ChartDatum[];
  /** Accessible name for the whole chart. */
  label: string;
  /** Value used as 100% of the bar; defaults to the largest value. */
  max?: number;
  /** Renders quieter bars (secondary series). */
  tone?: "accent" | "muted";
  className?: string;
  emptyText?: string;
}

/** Ranked horizontal bars: label, count and a proportional rule. */
export function BarList({ items, label, max, tone = "accent", className, emptyText = "No data yet" }: BarListProps) {
  if (items.length === 0) return <p className={cn("text-sm text-muted", className)}>{emptyText}</p>;
  const ceiling = Math.max(1, max ?? Math.max(...items.map((item) => item.value)));

  return (
    <ul aria-label={label} className={cn("flex flex-col", className)}>
      {items.map((item) => {
        const pct = Math.round(clamp01(item.value / ceiling) * 100);
        return (
          <li key={item.label} className="border-b border-line py-3 last:border-b-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-sm text-ink">{item.label}</span>
              <span className="desk-figure shrink-0 text-sm text-ink tabular-nums">
                {item.value.toLocaleString()}
                {item.suffix}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]" aria-hidden>
              <div
                className={cn("h-full rounded-full transition-[width] duration-500", tone === "accent" ? "bg-accent" : "bg-ink-300")}
                style={{ width: `${pct}%` }}
              />
            </div>
            {item.hint ? <p className="mt-1 text-xs text-muted">{item.hint}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

export interface ColumnTrendProps {
  points: ChartDatum[];
  label: string;
  /** Pixel floor for a bar so a zero still reads as a slot. */
  minHeight?: number;
  className?: string;
  /** Draws a dashed average line. */
  average?: number | null;
  suffix?: string;
}

/** Vertical columns with a baseline — for a handful of ordered periods. */
export function ColumnTrend({ points, label, minHeight = 4, className, average, suffix = "" }: ColumnTrendProps) {
  if (points.length === 0) return <p className={cn("text-sm text-muted", className)}>No data yet</p>;
  const max = Math.max(1, ...points.map((point) => point.value));
  const summary = points.map((point) => `${point.label}: ${point.value}${suffix}`).join(", ");

  return (
    <>
      <ColumnTrendChart points={points} max={max} minHeight={minHeight} className={className} average={average} suffix={suffix} label={label} summary={summary} />
      <ChartTable items={points} label={label} suffix={suffix} />
    </>
  );
}

function ColumnTrendChart({
  points,
  max,
  minHeight,
  className,
  average,
  suffix,
  label,
  summary,
}: {
  points: ChartDatum[];
  max: number;
  minHeight: number;
  className?: string;
  average?: number | null;
  suffix: string;
  label: string;
  summary: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div role="img" aria-label={`${label}. ${summary}`} className="relative flex h-32 items-end gap-2 border-b border-line pb-px">
        {average != null && average > 0 ? (
          <span
            aria-hidden
            className="absolute right-0 left-0 border-t border-dashed border-accent/50"
            style={{ bottom: `${clamp01(average / max) * 100}%` }}
          />
        ) : null}
        {points.map((point) => (
          <div key={point.label} className="group flex h-full min-w-0 flex-1 flex-col justify-end" title={`${point.label}: ${point.value}${point.suffix ?? suffix}`}>
            <span className="mb-1 hidden text-center text-[11px] text-muted tabular-nums group-hover:block">{point.value}{point.suffix ?? suffix}</span>
            <div
              className="w-full rounded-t-[4px] bg-accent/85 transition-[height] duration-500 group-hover:bg-accent"
              style={{ height: `max(${minHeight}px, ${Math.round((point.value / max) * 100)}%)` }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="flex gap-2">
        {points.map((point) => (
          <span key={point.label} className="min-w-0 flex-1 truncate text-center text-[11px] text-muted">
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  /** Tailwind stroke-* class controlling the ring colour. */
  toneClass: string;
  /** Tailwind bg-* class for the legend swatch; defaults to matching toneClass. */
  swatchClass?: string;
}

export interface DonutProps {
  segments: DonutSegment[];
  label: string;
  /** Big number in the middle (already formatted). */
  centerValue: string;
  centerLabel?: string;
  className?: string;
  size?: number;
}

/** A single-ring donut with a centre figure and a legend; gaps keep slices apart. */
export function Donut({ segments, label, centerValue, centerLabel, className, size = 148 }: DonutProps) {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const visible = segments.filter((segment) => segment.value > 0);
  let offset = 0;
  const summary = visible.map((segment) => `${segment.label}: ${segment.value}`).join(", ");

  return (
    <div className={cn("flex flex-wrap items-center gap-5", className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`${label}. ${summary || "No data"}`}>
          <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="11" className="stroke-ink/[0.08]" />
          {visible.map((segment) => {
            const share = segment.value / (total || 1);
            const dash = Math.max(0, share * circumference - 2);
            const circle = (
              <circle
                key={segment.label}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                strokeWidth="11"
                strokeLinecap="butt"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
                className={segment.toneClass}
              />
            );
            offset += share * circumference;
            return circle;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="desk-figure text-2xl leading-none text-ink">{centerValue}</span>
          {centerLabel ? <span className="mt-1 max-w-24 text-center text-[11px] leading-tight text-muted">{centerLabel}</span> : null}
        </div>
      </div>
      <ul className="flex min-w-0 flex-1 flex-col gap-2">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-muted">
              <span className={cn("size-2.5 shrink-0 rounded-[3px]", segment.swatchClass ?? "bg-ink-300")} aria-hidden />
              <span className="truncate">{segment.label}</span>
            </span>
            <span className="desk-figure shrink-0 text-ink tabular-nums">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
