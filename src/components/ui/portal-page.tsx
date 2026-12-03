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
  /** Content under the header. */
  children?: ReactNode;
  className?: string;
}

/** Page body for the portals: `PageHeader` plus content inside a centred container on mist. */
export function PortalPage({ title, description, actions, breadcrumbs, eyebrow, children, className }: PortalPageProps) {
  return (
    <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)} data-portal-page>
      <PageHeader title={title} description={description} actions={actions} breadcrumbs={breadcrumbs} eyebrow={eyebrow} />
      <div data-portal-body className="mt-6 lg:mt-8 [&>*:first-child]:animate-rise">{children}</div>
    </div>
  );
}
