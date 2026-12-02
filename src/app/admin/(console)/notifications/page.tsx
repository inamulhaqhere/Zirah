import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { NotificationsInbox } from "@/components/portal/notifications-inbox";

export const metadata: Metadata = { title: "Notifications" };

export default async function AdminNotificationsPage() {
  await requireAdminPage("/admin/notifications");
  return (
    <PortalPage title="Notifications" description="Approvals, escalations and system messages raised to you.">
      <NotificationsInbox />
    </PortalPage>
  );
}
