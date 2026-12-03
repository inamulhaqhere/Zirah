import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { MaintenanceControl } from "@/components/portal/admin/maintenance-control";
import { readMaintenance } from "@/lib/services/maintenance";

export const metadata: Metadata = { title: "Maintenance · Admin" };

export default async function AdminMaintenancePage() {
  await requireAdminPage("/admin/maintenance");
  const state = await readMaintenance();

  return (
    <PortalPage
      title="Maintenance mode"
      description="Put the public site behind a notice while you upgrade it. Portals keep working, and you can undo it in one click."
      breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Maintenance" }]}
    >
      <MaintenanceControl initial={state} />
    </PortalPage>
  );
}
