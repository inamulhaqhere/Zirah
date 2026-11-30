import type { ReactNode } from "react";
import { cn } from "./cn";

export interface DividerProps {
  orientation?: "horizontal" | "vertical";
  /** Text in the middle of a horizontal divider. */
  label?: ReactNode;
  className?: string;
}

/** Horizontal or vertical rule; with `label` it becomes a "— OR —" divider. */
export function Divider({ orientation = "horizontal", label, className }: DividerProps) {
  if (orientation === "horizontal" && label) {
    return (
      <div role="separator" className={cn("flex w-full items-center gap-3", className)}>
        <span className="h-px flex-1 bg-line" aria-hidden />
        <span className="text-xs font-semibold tracking-wider text-muted uppercase">{label}</span>
        <span className="h-px flex-1 bg-line" aria-hidden />
      </div>
    );
  }

  return (
    <hr
      aria-orientation={orientation === "vertical" ? "vertical" : undefined}
      className={cn(
        "shrink-0 border-0 bg-line",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px self-stretch",
        className
      )}
    />
  );
}
