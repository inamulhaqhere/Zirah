import { PageSkeleton } from "@/components/portal";

// Admin pages are server-rendered from live data; this keeps the frame steady
// while the next console route resolves.
export default function AdminLoading() {
  return <PageSkeleton cards={3} lines={8} />;
}
