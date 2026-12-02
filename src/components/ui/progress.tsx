import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  /** Current value from 0 to 100 (values outside are clamped). */
  value: number;
  /** Accessible name, e.g. "Course progress". */
  label?: string;
  /** Shows the percentage on the right (default true). */
  showValue?: boolean;
  tone?: "accent" | "red" | "ink" | "success" | "info";
  trackClassName?: string;
  className?: string;
}

const TONES = {
  accent: "bg-accent",
  red: "bg-red",
  ink: "bg-ink",
  success: "bg-success-500",
  info: "bg-info-500",
} as const;

/** Progress bar with an accessible value. */
export function Progress({
  value,
  label,
  showValue = true,
  tone = "accent",
  trackClassName,
  className,
  ...props
}: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const percent = Math.round(clamped);

  return (
    <div className={cn("flex flex-col gap-1.5", className)} {...props}>
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-3 text-sm">
          {label && <span className="font-medium text-ink">{label}</span>}
          {showValue && (
            <span className="font-semibold text-ink tabular-nums">{percent}%</span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%`}
        className={cn("h-2 w-full overflow-hidden rounded-full bg-ink-100", trackClassName)}
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none", TONES[tone])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
