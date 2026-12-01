import { PortalPage, Skeleton } from "@/components/ui";

/** Same silhouette as an admin console page: title, stats, then a dense table. */
export default function Loading() {
  return (
    <PortalPage title={<Skeleton className="h-9 w-64" />} description={<Skeleton className="h-4 w-96 max-w-full" />}>
      <div aria-hidden className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-card" />
          ))}
        </div>
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          <div className="flex items-center gap-6 border-b border-border bg-surface-2 px-6 py-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex flex-col divide-y divide-border">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex items-center gap-6 px-6 py-4">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-1/5" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PortalPage>
  );
}
