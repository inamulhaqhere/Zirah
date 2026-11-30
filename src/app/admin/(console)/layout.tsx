import type { Metadata } from "next";
import { PortalFrame, ADMIN_NAV } from "@/components/portal";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · ZIRAH Admin" } };

// No role restriction here: access is decided per navigation entry by permission
// (students and mentors without an admin permission are sent to their own portal).
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalFrame
      nav={ADMIN_NAV}
      homeHref="/admin"
      title="Admin"
      navLabel="Admin navigation"
      brandTone="dark"
      profileHref="/admin/profile"
      loginHref="/admin/login"
    >
      {children}
    </PortalFrame>
  );
}
