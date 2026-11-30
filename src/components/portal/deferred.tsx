import { Suspense, type ReactNode } from "react";
import { DetailSkeleton } from "./states";

/**
 * Suspense boundary for page content that reads cookies, headers or
 * `searchParams` (required with Cache Components) while a skeleton is shown.
 */
export function Deferred({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return <Suspense fallback={fallback ?? <DetailSkeleton />}>{children}</Suspense>;
}
