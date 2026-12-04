import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface SectionHeadProps {
  /** Section title, rendered as an `h2`. */
  title: ReactNode;
  /** One quiet line under the title. */
  description?: ReactNode;
  /** How many records the section covers; shown as a chip after the title. */
  count?: number;
  /** Label of the link on the right, e.g. "View all". */
  action?: { href: string; label: string };
  /** Extra controls before the action link (a filter, a toggle). */
  children?: ReactNode;
  className?: string;
}

/**
 * Title, count and a link for a block inside a page. Keeps every panel on the
 * three portals reading the same way: title on the left, the way out on the
 * right, numbers as a quiet chip instead of a sentence.
 */
export function SectionHead({ title, description, count, action, children, className }: SectionHeadProps) {
  return (
    <div className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1", className)}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <h2 className="font-display text-[19px] leading-tight tracking-[-0.01em] text-ink">{title}</h2>
          {typeof count === "number" && (
            <span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs font-semibold text-ink-600 tabular-nums">{count.toLocaleString("en-US")}</span>
          )}
        </div>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      <div className="flex flex-wrap items-baseline gap-3">
        {children}
        {action && (
          <Link href={action.href} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
            {action.label}
            <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
