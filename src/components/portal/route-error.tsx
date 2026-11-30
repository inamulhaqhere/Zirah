"use client";

import { Alert, Button } from "@/components/ui";

/** Body of an `error.tsx`: shown when a page segment throws while rendering. */
export function RouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Alert variant="danger" title="This page didn’t load" className="rounded-card">
      <p>Something went wrong while showing this page. Your data is safe — try again.</p>
      <div className="mt-3">
        <Button size="sm" onClick={reset}>
          Try again
        </Button>
      </div>
    </Alert>
  );
}
