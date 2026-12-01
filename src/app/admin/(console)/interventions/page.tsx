import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Card, CardBody } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDateTime, personName } from "@/lib/client/format";

type Student = { id: string; firstName: string; lastName: string; email: string };
type Enrollment = { student: Student; course: { id: string; title: string; code: string } };
type Alert = {
  id: string; type: string; severity: string; status: string; details: unknown; createdAt: string;
  student: Student; course: { id: string; title: string; code: string } | null;
  reviews: { id: string; action: string; note: string | null; createdAt: string; actor: { firstName: string; lastName: string } }[];
};
const messageOf = (details: unknown) => typeof details === "object" && details && "message" in details ? String(details.message) : "—";

export default async function InterventionsPage() {
  await requireAdminPage("/admin/interventions");
  const [alertsLoad, enrollmentsLoad] = await Promise.all([load<Alert[]>("/api/mentor/alerts"), load<Enrollment[]>("/api/mentor/students")]);
  if (!alertsLoad.ok) return <PageLoadError title="Interventions" error={alertsLoad.error} />;
  if (!enrollmentsLoad.ok) return <PageLoadError title="Interventions" error={enrollmentsLoad.error} />;
  const alerts = alertsLoad.data;
  const enrollments = enrollmentsLoad.data;
  const students = [...new Map(enrollments.map((e) => [e.student.id, e.student])).values()];
  return (
    <PortalPage title="Interventions" description="Improvement plans, review notes and outcomes for students who need support.">
      <Card className="mb-6"><CardBody><details><summary className="cursor-pointer font-semibold text-ink">Open an intervention</summary><div className="mt-4"><JsonForm path="/api/mentor/alerts" submitLabel="Open intervention" fields={[
        { name: "studentId", label: "Student", type: "select", required: true, options: students.map((s) => ({ value: s.id, label: `${personName(s)} · ${s.email}` })) },
        { name: "type", label: "Concern", type: "select", required: true, options: ["DECLINING_ATTENDANCE", "FALLING_GRADES", "ASSIGNMENT_DELAYS", "INCOMPLETE_LABS", "LOW_PARTICIPATION"].map((v) => ({ value: v, label: v.replace(/_/g, " ") })) },
        { name: "severity", label: "Severity", type: "select", options: ["LOW", "MEDIUM", "HIGH"].map((v) => ({ value: v, label: v })), defaultValue: "MEDIUM" },
        { name: "message", label: "Support plan", type: "textarea", required: true },
      ]} /></div></details></CardBody></Card>
      <DataTable<Alert> caption="Intervention alerts" rows={alerts} rowKey={(a) => a.id} empty={{ title: "No interventions", description: "Open a plan when attendance, grades or participation need attention." }} columns={[
        { key: "student", header: "Student", cell: (a) => <span>{personName(a.student)}<span className="block text-xs text-muted">{a.course?.code ?? "General"}</span></span> },
        { key: "type", header: "Concern", cell: (a) => <span>{a.type.replace(/_/g, " ")}<span className="block max-w-xs text-xs font-normal text-muted">{messageOf(a.details)}</span></span> },
        { key: "severity", header: "Severity", cell: (a) => <Badge variant={a.severity === "HIGH" ? "red" : a.severity === "MEDIUM" ? "amber" : "neutral"}>{a.severity}</Badge> },
        { key: "status", header: "Status", cell: (a) => <Badge variant={a.status === "RESOLVED" ? "green" : "neutral"}>{a.status}</Badge> },
        { key: "history", header: "Reviews", cell: (a) => <span>{a.reviews.length}<span className="block text-xs text-muted">{a.reviews[0] ? `${a.reviews[0].action} · ${formatDateTime(a.reviews[0].createdAt)}` : "No reviews"}</span></span> },
        { key: "review", header: "Review", cell: (a) => <details><summary className="cursor-pointer text-sm text-muted">Add review</summary><div className="mt-2 min-w-64"><JsonForm path={`/api/mentor/alerts/${a.id}/review`} submitLabel="Save review" fields={[
          { name: "action", label: "Decision", type: "select", required: true, options: ["ACKNOWLEDGED", "RESOLVED", "DISMISSED", "REOPENED"].map((v) => ({ value: v, label: v })) },
          { name: "note", label: "Review note", type: "textarea" },
        ]} /></div></details> },
      ]} />
    </PortalPage>
  );
}
