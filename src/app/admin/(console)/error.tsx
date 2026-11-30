"use client";

import { PortalPage } from "@/components/ui";
import { RouteError } from "@/components/portal/route-error";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PortalPage title="Something went wrong">
      <RouteError error={error} reset={reset} />
    </PortalPage>
  );
}
