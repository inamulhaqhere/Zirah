import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Progress } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";

type EnrollmentRow = {
  id: string; status: string; progressPct: string | number; finalGrade: string | number | null;
  student: { id: string; firstName: string; lastName: string; email: string };
  course: { id: string; title: string; code: string };
  batch: { id: string; name: string } | null;
  division: { code: string };
};

export default async function StudentsPage() {
  await requireAdminPage("/admin/students");
  const loaded = await load<EnrollmentRow[]>("/api/enrollments");
  if (!loaded.ok) return <PageLoadError title="Students" error={loaded.error} />;
  const enrollments = loaded.data;
  const seen = new Set<string>();
  const students = enrollments.filter((e) => {
    if (seen.has(e.student.id)) return false;
    seen.add(e.student.id);
    return true;
  });
  return (
    <PortalPage title="Students" description="Enrolled students within your division scope, with live progress from their enrollments.">
      <DataTable<EnrollmentRow>
        caption="Students"
        rows={students}
        rowKey={(e) => e.student.id}
        empty={{ title: "No students yet", description: "Enroll students from the Admissions page." }}
        columns={[
          { key: "name", header: "Student", cell: (e) => <span className="font-medium text-ink">{e.student.firstName} {e.student.lastName}<span className="block text-xs font-normal text-muted">{e.student.email}</span></span> },
          { key: "division", header: "Division", cell: (e) => <Badge variant="neutral">{e.division.code}</Badge> },
          { key: "courses", header: "Courses", cell: (e) => enrollments.filter((x) => x.student.id === e.student.id).map((x) => x.course.code).join(", ") },
          { key: "progress", header: "Progress", cell: (e) => <span className="flex min-w-32 items-center gap-2"><Progress value={Number(e.progressPct)} /><span className="text-xs text-muted">{Math.round(Number(e.progressPct))}%</span></span> },
          { key: "status", header: "Status", cell: (e) => e.status.replace(/_/g, " ") },
        ]}
      />
    </PortalPage>
  );
}
