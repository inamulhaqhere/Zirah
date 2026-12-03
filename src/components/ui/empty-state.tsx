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

/**
 * Picks a scene from the wording of the title, so a page that only passes a
 * title still gets a drawing of its own subject instead of the generic inbox.
 */
const SCENE_BY_WORD: [RegExp, EmptyArtKind][] = [
  [/payment|invoice|fee|receipt|due/i, "payments"],
  [/course|class|batch|subject/i, "courses"],
  [/student|mentor|roster|people|applicant/i, "students"],
  [/session|schedule|calendar|slot|today/i, "schedule"],
  [/grad|submission|assignment|quiz|mark/i, "grading"],
  [/alert|notice|incident/i, "alerts"],
  [/lab|resource|material|library/i, "labs"],
  [/certificate|award|achievement/i, "certificates"],
  [/message|thread|note|comment/i, "messages"],
  [/notification|inbox|read/i, "notifications"],
];

export function sceneForTitle(title: ReactNode): EmptyArtKind {
  if (typeof title !== "string") return "default";
  for (const [pattern, kind] of SCENE_BY_WORD) {
    if (pattern.test(title)) return kind;
  }
  return "default";
}

/** Shown when a list or table has no data yet. */
export function EmptyState({
  title,
  description,
  action,
  icon,
  art,
  as: Tag = "h3",
  className,
}: EmptyStateProps) {
  const scene = art ?? sceneForTitle(title);
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center",
        className
      )}
    >
      {icon && !art ? (
        <span className="flex size-14 items-center justify-center rounded-full bg-mist text-muted">
          {(() => {
            const Icon = icon;
            return <Icon className="size-6" strokeWidth={1.75} aria-hidden />;
          })()}
        </span>
      ) : (
        <EmptyArt kind={scene} className="h-24 w-24 text-ink-300" />
      )}
      <Tag className="mt-5 font-sans text-lg font-semibold tracking-normal">{title}</Tag>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
