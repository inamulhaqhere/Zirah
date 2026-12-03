import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TimelineItem {
  title: ReactNode;
  /** Short timestamp, already formatted. */
  time?: string;
  description?: ReactNode;
  href?: string;
  icon?: ReactNode;
  tone?: "accent" | "muted" | "warn";
}

export interface TimelineProps {
  items: TimelineItem[];
  label?: string;
  className?: string;
  empty?: ReactNode;
}

const dotTone: Record<NonNullable<TimelineItem["tone"]>, string> = {
  accent: "bg-accent ring-accent-soft",
  muted: "bg-ink-300 ring-ink/[0.06]",
  warn: "bg-amber-500 ring-amber-100",
};

/** One vertical activity line for timelines, audit trails and alert history. */
export function Timeline({ items, label = "Activity", className, empty }: TimelineProps) {
  if (items.length === 0) return <>{empty ?? <p className="text-sm text-muted">Nothing recorded yet.</p>}</>;

  return (
    <ol aria-label={label} className={cn("relative", className)}>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        const title = item.href ? (
          <Link href={item.href} className="font-medium text-ink transition-colors hover:text-accent">
            {item.title}
          </Link>
        ) : (
          <span className="font-medium text-ink">{item.title}</span>
        );

        return (
          <li key={index} className="relative flex gap-3 pb-4 last:pb-0">
            {!last ? <span aria-hidden className="absolute top-4 bottom-0 left-[7px] w-px bg-line" /> : null}
            <span
              aria-hidden
              className={cn("relative mt-1.5 size-3.5 shrink-0 rounded-full ring-4", dotTone[item.tone ?? "muted"])}
            >
              {item.icon ? <span className="absolute inset-0 grid place-items-center text-white [&>svg]:size-2">{item.icon}</span> : null}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                {title}
                {item.time ? <span className="text-xs text-muted tabular-nums">{item.time}</span> : null}
              </div>
              {item.description ? <div className="mt-0.5 text-sm text-muted">{item.description}</div> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
