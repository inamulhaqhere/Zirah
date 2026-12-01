import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Card, CardBody } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDateTime, formatPercent, personName } from "@/lib/client/format";

type Session = { id: string; title: string; status: string; startsAt: string; endsAt: string; course: { code: string }; batch: { name: string } };
type Attendance = {
  id: string; status: string; method: string; presentSeconds: number; sessionSeconds: number; attendanceRatio: string; correctionReason: string | null;
  student: { id: string; firstName: string; lastName: string; email: string };
  session: { id: string; title: string; startsAt: string; course: { code: string }; batch: { name: string } };
  corrections: unknown[];
};
const statuses = ["PRESENT", "LATE", "PARTIAL", "ABSENT", "EXCUSED"].map((value) => ({ value, label: value }));

export default async function AdminAttendancePage() {
  await requireAdminPage("/admin/attendance");
  const [recordsLoad, sessionsLoad] = await Promise.all([load<Attendance[]>("/api/attendance"), load<Session[]>("/api/sessions")]);
  if (!recordsLoad.ok) return <PageLoadError title="Attendance" error={recordsLoad.error} />;
  if (!sessionsLoad.ok) return <PageLoadError title="Attendance" error={sessionsLoad.error} />;
  const records = recordsLoad.data;
  const sessions = sessionsLoad.data;
  return (
    <PortalPage title="Attendance" description="Presence-backed records with auditable manual corrections.">
      <Card className="mb-6"><CardBody>
        <details>
          <summary className="cursor-pointer font-semibold text-ink">Mark attendance manually</summary>
          <p className="mt-2 text-sm text-muted">Use this only when a documented exception requires it. Automatic attendance comes from heartbeat presence, not a Join click.</p>
          <div className="mt-4"><JsonForm path="/api/attendance/manual" submitLabel="Save attendance" fields={[
            { name: "sessionId", label: "Class session", type: "select", required: true, options: sessions.map((s) => ({ value: s.id, label: `${s.course.code} · ${s.title} · ${formatDateTime(s.startsAt)}` })) },
            { name: "studentId", label: "Student ID", required: true, help: "The student must be actively enrolled in this session's batch." },
            { name: "status", label: "Status", type: "select", required: true, options: statuses },
            { name: "reason", label: "Reason", type: "textarea", required: true },
          ]} /></div>
        </details>
      </CardBody></Card>
      {sessions.some((s) => s.status === "ENDED") && <div className="mb-6 flex flex-wrap gap-2">{sessions.filter((s) => s.status === "ENDED").slice(0, 5).map((s) => <ActionButton key={s.id} path={`/api/sessions/${s.id}/recalculate`} label={`Recalculate ${s.title}`} size="sm" variant="ghost" confirm="Recalculate this ended session from its stored presence heartbeats?" />)}</div>}
      <DataTable<Attendance> caption="Attendance records" rows={records} rowKey={(r) => r.id} empty={{ title: "No attendance records", description: "End a live class to settle attendance for its enrolled students." }} columns={[
        { key: "student", header: "Student", cell: (r) => <span>{personName(r.student)}<span className="block text-xs text-muted">{r.student.email}</span></span> },
        { key: "session", header: "Class", cell: (r) => <span>{r.session.title}<span className="block text-xs text-muted">{r.session.course.code} · {formatDateTime(r.session.startsAt)}</span></span> },
        { key: "status", header: "Status", cell: (r) => <Badge variant={["PRESENT", "LATE"].includes(r.status) ? "green" : r.status === "ABSENT" ? "red" : "amber"}>{r.status}</Badge> },
        { key: "presence", header: "Verified presence", cell: (r) => `${formatPercent(r.attendanceRatio)} · ${Math.round(r.presentSeconds / 60)}/${Math.round(r.sessionSeconds / 60)} min` },
        { key: "method", header: "Method", cell: (r) => <span>{r.method}<span className="block text-xs text-muted">{r.corrections.length} corrections</span></span> },
        { key: "correct", header: "Correct", cell: (r) => <details><summary className="cursor-pointer text-sm text-muted">Correction</summary><div className="mt-2 min-w-64"><JsonForm path={`/api/attendance/${r.id}/correct`} submitLabel="Apply correction" fields={[
          { name: "status", label: "New status", type: "select", required: true, options: statuses, defaultValue: r.status },
          { name: "reason", label: "Reason", type: "textarea", required: true },
        ]} /></div></details> },
      ]} />
    </PortalPage>
  );
}
