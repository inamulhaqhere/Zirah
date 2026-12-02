import type { Metadata } from "next";
import { PortalFrame, MENTOR_NAV } from "@/components/portal";

export const metadata: Metadata = { title: { default: "Mentor Portal", template: "%s · ZIRAH Academy" } };

export default function MentorLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalFrame roles={["MENTOR"]} nav={MENTOR_NAV} homeHref="/portal/mentor" title="Mentor Portal" navLabel="Mentor portal" brandTone="dark" profileHref="/portal/mentor/profile">
      {children}
    </PortalFrame>
  );
}
