import { PageSkeleton } from "@/components/portal";

// The student desk loads per request; skeleton cards match its two-column notes.
export default function StudentLoading() {
  return <PageSkeleton cards={2} lines={6} />;
}
