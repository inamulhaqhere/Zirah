import { PortalPage, Skeleton } from "@/components/ui";

/** Same silhouette as the mentor overview: title, stats, two table cards. */
export default function Loading() {
  return (
    <PortalPage title={<Skeleton className="h-9 w-64" />} description={<Skeleton className="h-4 w-80 max-w-full" />}>
      <div aria-hidden className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-card" />
          ))}
        </div>
        {Array.from({ length: 2 }, (_, card) => (
          <div key={card} className="rounded-card border border-border bg-surface">
            <div className="flex flex-col gap-2 border-b border-border px-6 py-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
            <div className="flex flex-col divide-y divide-border px-6">
              {Array.from({ length: 5 }, (_, row) => (
                <div key={row} className="flex items-center gap-6 py-4">
                  <Skeleton className="h-4 w-1/4" />
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-16" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PortalPage>
  );
}
