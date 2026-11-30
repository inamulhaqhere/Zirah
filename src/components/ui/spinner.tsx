import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface SpinnerProps {
  /** Visual size of the spinner. */
  size?: "sm" | "md" | "lg";
  /**
   * Text announced to screen readers (default "Loading").
   * Pass `null` for a purely decorative spinner.
   */
  label?: string | null;
  /** Visible text after the spinner; defaults to `label` when it is a string. */
  children?: ReactNode;
  /** `brand` (red, default), `muted` (grey) or `inherit` (current text colour). */
  tone?: "brand" | "muted" | "inherit";
  className?: string;
}

const SIZES = {
  sm: "size-3.5",
  md: "size-5",
  lg: "size-7",
} as const;

const TONES = {
  brand: "text-red",
  muted: "text-muted",
  inherit: "text-current",
} as const;

export function Spinner({ size = "md", label = "Loading", children, tone = "brand", className }: SpinnerProps) {
  const icon = (
    <LoaderCircle className={cn("animate-spin", SIZES[size])} strokeWidth={1.75} aria-hidden />
  );
  const text = children ?? label;

  if (text === null || text === undefined) {
    return (
      <span className={cn("inline-flex shrink-0", TONES[tone], className)} aria-hidden>
        {icon}
      </span>
    );
  }

  return (
    <span
      role="status"
      className={cn("inline-flex items-center gap-2 text-sm", tone === "inherit" ? "text-current" : TONES[tone], className)}
    >
      {icon}
      <span>{text}</span>
    </span>
  );
}
