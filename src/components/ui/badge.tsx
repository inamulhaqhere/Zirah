import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type BadgeVariant = "neutral" | "red" | "green" | "amber" | "blue";

const VARIANTS: Record<BadgeVariant, { badge: string; dot: string }> = {
  neutral: { badge: "border-ink-200 bg-ink-100 text-ink-700", dot: "bg-ink-400" },
  red: { badge: "border-red-200 bg-red-50 text-red-700", dot: "bg-red" },
  green: { badge: "border-success-200 bg-success-50 text-success-700", dot: "bg-success-500" },
  amber: { badge: "border-warning-200 bg-warning-50 text-warning-700", dot: "bg-warning-500" },
  blue: { badge: "border-info-200 bg-info-50 text-info-700", dot: "bg-info-500" },
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  /** Leading colour dot. */
  dot?: boolean;
  size?: "sm" | "md";
}

export function Badge({ variant = "neutral", dot = false, size = "md", className, children, ...props }: BadgeProps) {
  const { badge, dot: dotClass } = VARIANTS[variant];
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
      {dot && <span className={cn("size-1.5 shrink-0 rounded-full", dotClass)} aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  );
}
