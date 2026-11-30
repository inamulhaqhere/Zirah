import { PortalPage, Skeleton } from "@/components/ui";

/** Same silhouette as a portal list page: title, stat cards, table rows. */
export default function Loading() {
  return (
    <PortalPage title={<Skeleton className="h-9 w-64" />} description={<Skeleton className="h-4 w-80 max-w-full" />}>
      <div aria-hidden className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-card" />
          ))}
        </div>
        <div className="flex flex-col gap-3 rounded-card border border-line bg-white p-6">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-4 w-full" />
          ))}
        </div>
      </div>
    </PortalPage>
  );
}
