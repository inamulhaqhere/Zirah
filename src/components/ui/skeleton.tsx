import { cn } from "./cn";

export interface SkeletonProps {
  className?: string;
}

/** Loading placeholder. Purely visual: hidden from screen readers, animated. */
export function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-ink-100 motion-reduce:animate-none", className)} />;
}
