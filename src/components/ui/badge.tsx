import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type BadgeVariant = "neutral" | "red" | "green" | "amber" | "blue";

/**
 * Colour is never the only signal. Each tone also has a shape, so the badges
 * still separate green from amber in greyscale or with a colour-vision
 * deficiency: circle = good, diamond = waiting, triangle = bad, ring = info.
 */
const VARIANTS: Record<BadgeVariant, { badge: string; dot: string; glyph: string }> = {
  neutral: { badge: "border-ink-200 bg-ink-100 text-ink-700", dot: "bg-ink-400", glyph: "h-0.5 w-2 rounded-full bg-ink-400" },
  red: { badge: "border-red-200 bg-red-50 text-red-700", dot: "bg-red", glyph: "size-1.5 bg-red [clip-path:polygon(50%_0,100%_100%,0_100%)]" },
  green: { badge: "border-success-200 bg-success-50 text-success-700", dot: "bg-success-500", glyph: "size-1.5 rounded-full bg-success-500" },
  amber: { badge: "border-warning-200 bg-warning-50 text-warning-700", dot: "bg-warning-500", glyph: "size-1.5 rotate-45 rounded-[1px] bg-warning-500" },
  blue: { badge: "border-info-200 bg-info-50 text-info-700", dot: "bg-info-500", glyph: "size-1.5 rounded-full border-[1.5px] border-info-500" },
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  /** Leading colour dot. */
  dot?: boolean;
  /** Leading tone shape (circle, diamond, triangle, ring, dash). */
  glyph?: boolean;
  size?: "sm" | "md";
}

export function Badge({ variant = "neutral", dot = false, glyph = false, size = "md", className, children, ...props }: BadgeProps) {
  const { badge, dot: dotClass, glyph: glyphClass } = VARIANTS[variant];
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border font-semibold",
        size === "sm" ? "px-2 py-0.5 text-xs leading-4" : "px-2.5 py-0.5 text-xs leading-5",
        badge,
        className
      )}
      {...props}
    >
      {glyph && <span className={cn("shrink-0", glyphClass)} aria-hidden />}
      {!glyph && dot && <span className={cn("size-1.5 shrink-0 rounded-full", dotClass)} aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  );
}
