import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { Container } from "@/components/public/section";
import { ResumeSheetView } from "@/components/public/resume-sheet";
import { resumeSheetForStaff } from "@/lib/services/application-resume";

/** The applicant's résumé as staff see it. Guarded by the same page permission as the application. */
export default async function StaffResumePage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireAdminPage("/admin/applications/[id]/resume");
  const { id } = await params;
  let sheet;
  try {
    sheet = await resumeSheetForStaff(user, id);
  } catch {
    notFound();
  }
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 py-10 outline-none">
      <Container>
        <ResumeSheetView sheet={sheet} staff />
      </Container>
    </main>
  );
}
