import type { Metadata } from "next";
import { PortalFrame, STUDENT_NAV, StudentChromeProvider } from "@/components/portal";

export const metadata: Metadata = { title: { default: "Student Portal", template: "%s · ZIRAH Academy" } };

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentChromeProvider>
      <PortalFrame roles={["STUDENT"]} nav={STUDENT_NAV} homeHref="/portal/student" title="Student Portal" navLabel="Student portal" brandTone="dark">
        {children}
      </PortalFrame>
    </StudentChromeProvider>
  );
}
