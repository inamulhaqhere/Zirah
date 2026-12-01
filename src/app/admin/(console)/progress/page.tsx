import Link from "next/link";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Progress, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";
import { num, personName } from "@/lib/client/format";

type Enrollment = {
  id: string; status: string; progressPct: string; finalGrade: string | null;
  student: { id: string; firstName: string; lastName: string; email: string; status: string };
  course: { id: string; title: string; code: string }; batch: { id: string; name: string; code: string } | null;
};

export default async function ProgressPage() {
  await requireAdminPage("/admin/progress");
  const loaded = await load<Enrollment[]>("/api/mentor/students");
  if (!loaded.ok) return <PageLoadError title="Progress" error={loaded.error} />;
  const enrollments = loaded.data;
  const average = enrollments.length ? enrollments.reduce((sum, e) => sum + num(e.progressPct), 0) / enrollments.length : 0;
  return (
    <PortalPage title="Student progress" description="Enrollment-level progress and final grades across your permitted students.">
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-white p-5"><p className="text-sm text-muted">Enrollments</p><p className="mt-2 text-3xl font-semibold text-ink">{enrollments.length}</p></div>
        <div className="rounded-card border border-line bg-white p-5"><p className="text-sm text-muted">Average progress</p><p className="mt-2 text-3xl font-semibold text-ink">{average.toFixed(1)}%</p></div>
        <div className="rounded-card border border-line bg-white p-5"><p className="text-sm text-muted">Completed</p><p className="mt-2 text-3xl font-semibold text-ink">{enrollments.filter((e) => e.status === "COMPLETED").length}</p></div>
      </div>
      <DataTable<Enrollment> caption="Student progress" rows={enrollments} rowKey={(e) => e.id} empty={{ title: "No enrollments to report" }} columns={[
        { key: "student", header: "Student", cell: (e) => <Link className="font-medium text-ink hover:text-red" href={`/portal/mentor/students/${e.student.id}`}>{personName(e.student)}</Link> },
        { key: "course", header: "Course", cell: (e) => <span>{e.course.code}<span className="block text-xs text-muted">{e.batch?.name ?? "No batch"}</span></span> },
        { key: "status", header: "Status", cell: (e) => <Badge variant={e.status === "COMPLETED" ? "green" : "neutral"}>{e.status}</Badge> },
        { key: "progress", header: "Progress", cell: (e) => <span className="block min-w-36"><Progress value={num(e.progressPct)} /><span className="mt-1 block text-xs text-muted">{num(e.progressPct).toFixed(1)}%</span></span> },
        { key: "grade", header: "Final grade", cell: (e) => e.finalGrade ?? "—" },
      ]} />
    </PortalPage>
  );
}
