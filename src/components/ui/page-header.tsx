import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "./cn";

export interface Breadcrumb {
  label: ReactNode;
  /** Omit on the last item (the current page is not a link). */
  href?: string;
}

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Page title, rendered as a heading. */
  title: ReactNode;
  description?: ReactNode;
  /** Buttons or filters on the right. */
  actions?: ReactNode;
  breadcrumbs?: Breadcrumb[];
  /** Small red label above the title (e.g. "OUR PROGRAMS"). */
  eyebrow?: ReactNode;
  /** Heading level: `h1` for a page, `h2` for a section. */
  as?: "h1" | "h2";
  /**
   * Small facts under the description (term, cohort, last updated). Rendered as
   * a wrapping row of chips so the same slot reads the same on every portal.
   */
  meta?: ReactNode;
}

/** Standard page intro: eyebrow, title, description, actions and breadcrumbs. */
export function PageHeader({ title, description, actions, breadcrumbs, eyebrow, meta, as: Tag = "h1", className, ...props }: PageHeaderProps) {
  return (
    <div className={cn("animate-rise flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)} {...props}>
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-3">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <li key={index} className="flex items-center gap-1.5">
                    {crumb.href && !isLast ? (
                      <Link href={crumb.href} className="rounded-full transition-colors hover:text-ink">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span aria-current={isLast ? "page" : undefined} className="font-medium text-ink">
                        {crumb.label}
                      </span>
                    )}
                    {!isLast && <ChevronRight className="size-3.5 text-ink-300" strokeWidth={1.75} aria-hidden />}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-red uppercase">{eyebrow}</p>
        )}
        <Tag className="max-w-3xl text-balance">{title}</Tag>
        {description && <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">{description}</p>}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-3 md:pb-1">{actions}</div>}
    </div>
  );
}
