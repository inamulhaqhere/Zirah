import { cn } from "./cn";

export type MeterTone = "accent" | "success" | "warning" | "danger" | "neutral";

const FILL: Record<MeterTone, string> = {
  accent: "bg-accent",
  success: "bg-success-500",
  warning: "bg-warning-500",
  danger: "bg-red",
  neutral: "bg-ink-400",
};

const TEXT: Record<MeterTone, string> = {
  accent: "text-accent",
  success: "text-success-700",
  warning: "text-warning-700",
  danger: "text-red-700",
  neutral: "text-ink-600",
};

export interface MeterProps {
  /** Percentage complete. Clamped to 0–100; `null` renders an empty track. */
  value: number | null | undefined;
  /** Accessible name, e.g. "Progress in Cyber Security Foundations". */
  label: string;
  /** Text after the bar; defaults to the rounded percentage. */
  valueLabel?: string;
  /** Colour of the filled part. */
  tone?: MeterTone;
  /** Width of the whole meter. */
  className?: string;
  /** Hides the numeric label for dense table cells. */
  hideValue?: boolean;
}

/** Tone from a percentage, so a stalled learner reads as amber or red without a second column. */
export function meterTone(value: number | null | undefined): MeterTone {
  if (value == null || Number.isNaN(value)) return "neutral";
  if (value >= 75) return "success";
  if (value >= 40) return "accent";
  if (value >= 20) return "warning";
  return "danger";
}

/**
 * A number a reader has to do arithmetic on becomes a bar they can compare at a
 * glance. The track is always drawn, so 0% looks like empty rather than missing.
 */
export function Meter({ value, label, valueLabel, tone, className, hideValue = false }: MeterProps) {
  const safe = value == null || Number.isNaN(value) ? 0 : Math.max(0, Math.min(100, value));
  const resolved = tone ?? meterTone(value);
  return (
    <div className={cn("flex min-w-32 items-center gap-2.5", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(safe)}
        className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-ink-100"
      >
        <span className={cn("block h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none", FILL[resolved])} style={{ width: `${safe}%` }} />
      </div>
      {!hideValue && (
        <span className={cn("w-9 shrink-0 text-right text-xs font-semibold tabular-nums", TEXT[resolved])}>{Math.round(safe)}%</span>
      )}
    </div>
  );
}
