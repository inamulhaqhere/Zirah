import type { LucideIcon } from "lucide-react";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface StatDelta {
  /** Short value such as "+12%" or "3 fewer". */
  value: string;
  trend?: "up" | "down" | "neutral";
  /** Context such as "vs last month". */
  label?: string;
}

export interface StatCardProps {
  /** Metric name. */
  label: ReactNode;
  /** The number or text shown large. */
  value: ReactNode;
  /** Change against the previous period. */
  delta?: StatDelta;
  /** Leading icon in the tinted circle. */
  icon?: LucideIcon;
  /** Extra line under the value. */
  hint?: ReactNode;
  className?: string;
}

const DELTA_TONE = {
  up: "bg-success-50 text-success-700",
  down: "bg-red-50 text-red-700",
  neutral: "bg-ink-100 text-ink-700",
} as const;

export function StatCard({ label, value, delta, icon: Icon, hint, className }: StatCardProps) {
  const trend = delta?.trend ?? "neutral";
  const DeltaIcon = trend === "down" ? TrendingDown : trend === "up" ? TrendingUp : null;
  const trendText = trend === "down" ? "down " : trend === "up" ? "up " : "";

  return (
    <div className={cn("rounded-card border border-line bg-white p-5 shadow-soft", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Icon className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
        )}
      </div>
      <p className="animate-count-in mt-3 font-display text-3xl leading-none font-bold tracking-tight text-ink">{value}</p>
      {(delta || hint) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
                DELTA_TONE[trend]
              )}
            >
              {DeltaIcon && <DeltaIcon className="size-3.5" strokeWidth={2} aria-hidden />}
              <span className="sr-only">{trendText}</span>
              {delta.value}
            </span>
          )}
          {(delta?.label || hint) && <span className="text-muted">{delta?.label ?? hint}</span>}
        </div>
      )}
    </div>
  );
}
