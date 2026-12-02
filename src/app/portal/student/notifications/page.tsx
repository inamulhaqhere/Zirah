import type { Metadata } from "next";
import { PortalPage } from "@/components/ui";
import { NotificationsInbox } from "@/components/portal/notifications-inbox";

export const metadata: Metadata = { title: "Notifications" };

export default function StudentNotificationsPage() {
  return (
    <PortalPage title="Notifications" description="Reminders, results and payment updates, newest first.">
      <NotificationsInbox />
    </PortalPage>
  );
}
