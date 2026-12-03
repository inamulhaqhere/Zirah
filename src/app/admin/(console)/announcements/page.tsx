import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { AnnouncementManager } from "@/components/portal/admin/announcement-manager";
import { listAdminAnnouncements } from "@/lib/services/announcements";

export const metadata: Metadata = { title: "Announcements · Admin" };

export default async function AdminAnnouncementsPage() {
  await requireAdminPage("/admin/announcements");
  const rows = await listAdminAnnouncements();

  return (
    <PortalPage
      title="Announcements"
      description="One message, every portal. Announcements show as a banner and land in each user's notification bell."
      breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Announcements" }]}
      actions={<span className="hidden text-xs font-medium text-muted sm:inline">Visible instantly — no deploy needed</span>}
    >
      <AnnouncementManager initial={rows} />
    </PortalPage>
  );
}
