import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";
import { EmptyArt, type EmptyArtKind } from "./empty-art";

export interface EmptyStateProps {
  /** Heading of the empty state. */
  title: ReactNode;
  /** Explanation or instruction. */
  description?: ReactNode;
  /** Call to action (usually a `Button` or `ButtonLink`). */
  action?: ReactNode;
  icon?: LucideIcon;
  /** Line illustration drawn above the title instead of the icon badge. */
  art?: EmptyArtKind;
  /** Heading level for the title. */
  as?: "h2" | "h3" | "h4";
  className?: string;
}

/** Shown when a list or table has no data yet. */
export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
  art,
  as: Tag = "h3",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-dashed border-line bg-white px-6 py-14 text-center",
        className
      )}
    >
      {art ? (
        <EmptyArt kind={art} className="h-24 w-24 text-ink-300" />
      ) : (
        <span className="flex size-14 items-center justify-center rounded-full bg-mist text-muted">
          <Icon className="size-6" strokeWidth={1.75} aria-hidden />
        </span>
      )}
      <Tag className="mt-5 font-sans text-lg font-semibold tracking-normal">{title}</Tag>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
