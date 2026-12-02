"use client";

import { useLinkStatus } from "next/link";
import { cn } from "./cn";

/**
 * Navigation feedback for a link whose route is dynamic. Rendered inside the
 * `<Link>`: while the destination is being fetched the destination shows a
 * thin bar along its edge, so a tap never feels ignored.
 */
export function NavHint({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-2 bottom-0 h-[2px] overflow-hidden rounded-full transition-opacity duration-150",
        pending ? "opacity-100" : "opacity-0",
        className
      )}
    >
      <span className="block h-full w-full origin-left animate-nav-pending bg-accent" />
    </span>
  );
}
