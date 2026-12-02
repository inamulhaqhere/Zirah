import type { Metadata } from "next";
import { PortalPage } from "@/components/ui";
import { NotificationsInbox } from "@/components/portal/notifications-inbox";

export const metadata: Metadata = { title: "Notifications" };

export default function MentorNotificationsPage() {
  return (
    <PortalPage title="Notifications" description="Session changes, attendance flags and mentee notes.">
      <NotificationsInbox />
    </PortalPage>
  );
}
