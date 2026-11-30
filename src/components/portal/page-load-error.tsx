import { PortalPage } from "@/components/ui";
import type { ApiFetchError } from "@/lib/client/api-error";
import { LoadError } from "./states";

/** Whole-page error state for a server component whose data load failed. */
export function PageLoadError({ title, error }: { title: string; error: ApiFetchError }) {
  return (
    <PortalPage title={title}>
      <LoadError error={error} />
    </PortalPage>
  );
}
