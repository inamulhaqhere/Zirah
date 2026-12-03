import { ListSkeleton } from "@/components/ui";

/** Same silhouette as the settled list, so nothing jumps when data lands. */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl" aria-busy="true">
      <ListSkeleton />
    </div>
  );
}
