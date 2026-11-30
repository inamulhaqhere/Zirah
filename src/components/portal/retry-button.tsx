"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

/** Re-runs the server render of the current page (used after a failed load). */
export function RetryButton({ label = "Try again" }: { label?: string }) {
  const router = useRouter();
  return (
    <Button size="sm" variant="secondary" onClick={() => router.refresh()}>
      {label}
    </Button>
  );
}
