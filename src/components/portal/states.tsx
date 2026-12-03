import type { ReactNode } from "react";
import { Alert, Skeleton, cn } from "@/components/ui";
import type { ApiFetchError } from "@/lib/client/api-error";
import { RetryButton } from "./retry-button";

export interface ErrorStateProps {
  title: ReactNode;
  description?: ReactNode;
  /** Usually a `RetryButton`. */
  action?: ReactNode;
}

/** Inline error state for a section that could not be loaded. */
export function ErrorState({ title, description, action }: ErrorStateProps) {
  return (
    <Alert variant="danger" title={title} className="rounded-card">
      {description && <p>{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </Alert>
  );
}

/** Message of a failed page load, with a retry that re-fetches the server data. */
export function LoadError({ error, title }: { error: ApiFetchError | null; title?: ReactNode }) {
  const status = error?.status ?? 0;
  const heading =
    title ??
    (status === 403
      ? "You don’t have access to this page"
      : status === 404
        ? "We couldn’t find this"
        : status === 0
          ? "We couldn’t reach the server"
          : "Something went wrong");
  const detail =
    status === 0
      ? "Check your connection and try again."
      : status === 403
        ? "If you think you should have access, contact an administrator."
        : status === 404
          ? "It may have been removed, or the link is out of date."
          : error?.message;
  return <ErrorState title={heading} description={detail} action={<RetryButton />} />;
}

/** Heading + a paragraph + a block of cards, for any page while it loads. */
export function PageSkeleton({
  cards = 3,
  lines = 6,
  shape = "cards",
}: {
  cards?: number;
  lines?: number;
  /** Silhouette of the page: a console table, a dashboard of cards, or one record. */
  shape?: "cards" | "table";
}) {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      {cards > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: cards }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-card" />
          ))}
        </div>
      )}
      {shape === "table" ? (
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="flex items-center gap-6 border-b border-line bg-surface-2 px-6 py-4">
            {["w-24", "w-40", "w-28", "w-20"].map((width, index) => (
              <Skeleton key={index} className={cn("h-3", width)} />
            ))}
          </div>
          {WIDTHS.slice(0, lines).map((width, index) => (
            <div key={index} className="flex items-center gap-6 border-b border-line px-6 py-4 last:border-0">
              <Skeleton className={cn("h-4", width === "w-full" ? "w-1/4" : width)} />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          {WIDTHS.slice(0, lines).map((width, index) => (
            <Skeleton key={index} className={cn("h-4", width)} />
          ))}
        </div>
      )}
    </div>
  );
}

const WIDTHS = ["w-full", "w-full", "w-11/12", "w-full", "w-10/12", "w-full", "w-9/12", "w-full"];

/** Loading state for a single record page (title, facts, long text). */
export function DetailSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <Skeleton className="h-4 w-40" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-card" />
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>
    </div>
  );
}
