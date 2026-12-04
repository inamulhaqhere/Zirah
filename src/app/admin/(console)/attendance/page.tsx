import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Card, CardBody, FilterTabs, PaginationLinks } from "@/components/ui";
import { DataTable, PageLoadError, type SortDirection } from "@/components/portal";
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
const PAGE_SIZE = 25;

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string; sort?: string; dir?: string }>;
}) {
  await requireAdminPage("/admin/attendance");
  const query = await searchParams;
  const [recordsLoad, sessionsLoad, studentsLoad] = await Promise.all([
    load<Attendance[]>("/api/attendance"),
    load<Session[]>("/api/sessions"),
    load<{ id: string; firstName: string; lastName: string; email: string }[]>("/api/admin/users?roleKey=STUDENT&pageSize=500"),
  ]);
  if (!recordsLoad.ok) return <PageLoadError title="Attendance" error={recordsLoad.error} />;
  if (!sessionsLoad.ok) return <PageLoadError title="Attendance" error={sessionsLoad.error} />;
  const records = recordsLoad.data;
  const sessions = sessionsLoad.data;
  const studentOptions = studentsLoad.ok
    ? studentsLoad.data.map((student) => ({ value: student.id, label: `${student.firstName} ${student.lastName} · ${student.email}` }))
    : [];

  const status = query.status ?? "";
  const filtered = status ? records.filter((r) => r.status === status) : records;

  const sortKey = query.sort ?? "session";
  const sortDir: SortDirection = query.dir === "asc" ? "asc" : "desc";
  const factor = sortDir === "asc" ? 1 : -1;
  filtered.sort((a, b) => {
    if (sortKey === "student") return personName(a.student).localeCompare(personName(b.student)) * factor;
    if (sortKey === "status") return a.status.localeCompare(b.status) * factor;
    if (sortKey === "presence") return (Number(a.attendanceRatio) - Number(b.attendanceRatio)) * factor;
    return (new Date(a.session.startsAt).getTime() - new Date(b.session.startsAt).getTime()) * factor;
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(Number(query.page) || 1, 1), pageCount);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const hrefFor = (patch: { status?: string; page?: number; sort?: string; dir?: string }) => {
    const merged: Record<string, string | number | undefined> = { status, sort: query.sort, dir: query.dir, page: query.page, ...patch };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) {
      if (value === undefined || value === "") continue;
      if (key === "page" && Number(value) === 1) continue;
      params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `/admin/attendance?${qs}` : "/admin/attendance";
  };

  return (
    <PortalPage title="Attendance" description="Presence-backed records with auditable manual corrections.">
      <Card className="mb-6"><CardBody>
        <details>
          <summary className="cursor-pointer font-semibold text-ink">Mark attendance manually</summary>
          <p className="mt-2 text-sm text-muted">Use this only when a documented exception requires it. Automatic attendance comes from heartbeat presence, not a Join click.</p>
          <div className="mt-4"><JsonForm path="/api/attendance/manual" submitLabel="Save attendance" fields={[
            { name: "sessionId", label: "Class session", type: "select", required: true, options: sessions.map((s) => ({ value: s.id, label: `${s.course.code} · ${s.title} · ${formatDateTime(s.startsAt)}` })) },
            { name: "studentId", label: "Student", type: "select", required: true, options: studentOptions, help: studentOptions.length === 0 ? "No active students found for your divisions." : "The student must be actively enrolled in this session's batch." },
            { name: "status", label: "Status", type: "select", required: true, options: statuses },
            { name: "reason", label: "Reason", type: "textarea", required: true },
          ]} /></div>
        </details>
      </CardBody></Card>
      {sessions.some((s) => s.status === "ENDED") && <div className="mb-6 flex flex-wrap gap-2">{sessions.filter((s) => s.status === "ENDED").slice(0, 5).map((s) => <ActionButton key={s.id} path={`/api/sessions/${s.id}/recalculate`} label={`Recalculate ${s.title}`} size="sm" variant="ghost" confirm="Recalculate this ended session from its stored presence heartbeats?" />)}</div>}
      <FilterTabs
        label="Filter attendance by status"
        className="mb-5"
        active={status}
        href={(value) => hrefFor({ status: value, page: undefined })}
        items={[
          { value: "", label: "All", count: records.length },
          ...statuses.map((s) => ({ value: s.value, label: s.label.toLowerCase(), count: records.filter((r) => r.status === s.value).length })),
        ]}
      />
      <DataTable<Attendance> caption="Attendance records" rows={rows} rowKey={(r) => r.id} sort={{ column: sortKey, dir: sortDir, href: (column, dir) => hrefFor({ sort: column, dir, page: undefined }) }} empty={{ title: status ? "No records with this status" : "No attendance records", description: status ? "Try another status filter or show all records." : "End a live class to settle attendance for its enrolled students." }} columns={[
        { key: "student", header: "Student", sortable: true, cell: (r) => <span>{personName(r.student)}<span className="block text-xs text-muted">{r.student.email}</span></span> },
        { key: "session", header: "Class", sortable: true, cell: (r) => <span>{r.session.title}<span className="block text-xs text-muted">{r.session.course.code} · {formatDateTime(r.session.startsAt)}</span></span> },
        { key: "status", header: "Status", sortable: true, cell: (r) => <Badge variant={["PRESENT", "LATE"].includes(r.status) ? "green" : r.status === "ABSENT" ? "red" : "amber"}>{r.status}</Badge> },
        { key: "presence", header: "Verified presence", sortable: true, cell: (r) => <span className="tabular-nums">{formatPercent(r.attendanceRatio)} · {Math.round(r.presentSeconds / 60)}/{Math.round(r.sessionSeconds / 60)} min</span> },
        { key: "method", header: "Method", cell: (r) => <span>{r.method}<span className="block text-xs text-muted">{r.corrections.length} corrections</span></span> },
        { key: "correct", header: "Correct", cell: (r) => <details><summary className="cursor-pointer text-sm text-muted">Correction</summary><div className="mt-2 min-w-64"><JsonForm path={`/api/attendance/${r.id}/correct`} submitLabel="Apply correction" fields={[
          { name: "status", label: "New status", type: "select", required: true, options: statuses, defaultValue: r.status },
          { name: "reason", label: "Reason", type: "textarea", required: true },
        ]} /></div></details> },
      ]} />
      <PaginationLinks page={page} pageCount={pageCount} total={filtered.length} pageSize={PAGE_SIZE} href={(next) => hrefFor({ page: next })} />
    </PortalPage>
  );
}
