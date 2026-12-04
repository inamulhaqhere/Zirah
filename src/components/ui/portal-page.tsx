import type { ReactNode } from "react";
import { cn } from "./cn";
import { PageHeader, type Breadcrumb } from "./page-header";

export interface PortalPageProps {
  /** Page title, rendered as the `<h1>` of the page. */
  title: ReactNode;
  description?: ReactNode;
  /** Buttons or filters next to the title. */
  actions?: ReactNode;
  breadcrumbs?: Breadcrumb[];
  /** Small red label above the title. */
  eyebrow?: ReactNode;
  /** Quiet facts under the description (counts, term, last updated). */
  meta?: ReactNode;
  /** Content under the header. */
  children?: ReactNode;
  /** Keeps the header and its actions on screen while a long list scrolls. */
  stickyHeader?: boolean;
  className?: string;
}

/** Page body for the portals: `PageHeader` plus content inside a centred container on mist. */
export function PortalPage({
  title,
  description,
  actions,
  breadcrumbs,
  eyebrow,
  meta,
  children,
  stickyHeader = false,
  className,
}: PortalPageProps) {
  return (
    <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)} data-portal-page>
      <div
        data-portal-head
        className={cn(
          stickyHeader &&
            "sticky top-0 z-20 -mx-4 border-b border-line/60 bg-mist/85 px-4 pb-3 pt-4 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8",
        )}
      >
        <PageHeader title={title} description={description} actions={actions} breadcrumbs={breadcrumbs} eyebrow={eyebrow} meta={meta} />
      </div>
      <div data-portal-body className="mt-6 flex flex-col gap-6 [&>*:first-child]:animate-rise lg:mt-8 lg:gap-8">
        {children}
      </div>
    </div>
  );
}
