import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, CardHeader, Progress } from "@/components/ui";
import { DataTable, PageLoadError, StatusBadge } from "@/components/portal";
import { CopyLinkButton } from "@/components/portal/copy-link-button";
import { load } from "@/lib/client/server";
import { formatDate, formatPercent, formatScore } from "@/lib/client/format";

export const metadata: Metadata = { title: "Student" };

type Dossier = {
  profile: {
    id: string; firstName: string; lastName: string; email: string; phone: string | null; status: string;
    country: string | null; timezone: string; createdAt: string; lastLoginAt: string | null;
    role: { key: string; name: string };
  };
  enrollments: {
    id: string; status: string; progressPct: string | number; finalGrade: string | number | null;
    course: { title: string; code: string };
    batch: { id: string; name: string; code: string } | null;
    division: { code: string; name: string };
  }[];
  payments: { id: string; amount: string | number; currency: string; status: string; method: string; createdAt: string; enrollment: { course: { title: string } } }[];
  attendance: { id: string; status: string; session: { title: string; startsAt: string } }[];
  attendanceSummary: { sessions: number; present: number; absent: number; rate: number | null };
  submissions: { id: string; score: string | number | null; submittedAt: string; assignment: { title: string; maxScore: number } }[];
  certificates: { id: string; certificateId: string; status: string; issueDate: string; courseTitle: string }[];
  timeline: { id: string; title: string; occurredAt: string }[];
};

export default async function AdminStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminPage("/admin/students");
  const result = await load<Dossier>(`/api/admin/students/${id}`);
  if (!result.ok) return <PageLoadError title="Student" error={result.error} />;
  const d = result.data;
  const name = `${d.profile.firstName} ${d.profile.lastName}`;

  return (
    <PortalPage
      title={name}
      description={`${d.profile.email}${d.profile.phone ? ` · ${d.profile.phone}` : ""} · joined ${formatDate(d.profile.createdAt)}`}
      actions={<CopyLinkButton path={`/admin/students/${id}`} label="Copy link to this dossier" />}
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Attendance" value={d.attendanceSummary.rate === null ? "—" : formatPercent(d.attendanceSummary.rate)} note={`${d.attendanceSummary.present} of ${d.attendanceSummary.sessions} sessions`} />
        <Stat label="Enrollments" value={String(d.enrollments.length)} note={d.enrollments.filter((e) => e.status === "ACTIVE").length + " active"} />
        <Stat label="Grades" value={String(d.submissions.filter((s) => s.score !== null).length)} note={`${d.submissions.length} submitted`} />
        <Stat label="Certificates" value={String(d.certificates.length)} note={d.certificates.filter((c) => c.status === "ACTIVE").length + " active"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Account" description="Identity and access." />
          <CardBody>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Field label="Role" value={d.profile.role.name} />
              <Field label="Status" value={<StatusBadge status={d.profile.status} />} />
              <Field label="Time zone" value={d.profile.timezone || "—"} />
              <Field label="Country" value={d.profile.country || "—"} />
              <Field label="Last sign-in" value={d.profile.lastLoginAt ? formatDate(d.profile.lastLoginAt) : "Never"} />
              <Field label="Student ID" value={<code className="text-xs text-muted">{d.profile.id}</code>} />
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Attendance" description="Sessions marked, most recent first." />
          <CardBody>
            <div className="mb-4">
              <Progress value={d.attendanceSummary.rate === null ? 0 : Math.round(d.attendanceSummary.rate * 100)} label="Attendance rate" />
            </div>
            <ul className="flex flex-col divide-y divide-line text-sm">
              {d.attendance.length === 0 && <li className="py-3 text-muted">No attendance recorded yet.</li>}
              {d.attendance.slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate text-ink">{a.session.title}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                    <span className="tabular-nums">{formatDate(a.session.startsAt)}</span>
                    <StatusBadge status={a.status} size="sm" />
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Enrollments" description="Course, batch and division for every enrolment." />
          <CardBody>
            <DataTable
              caption="Enrollments"
              rows={d.enrollments}
              rowKey={(e) => e.id}
              empty={{ title: "No enrollments", description: "This student has not enrolled in a course yet." }}
              columns={[
                { key: "course", header: "Course", cell: (e) => <><span className="font-medium text-ink">{e.course.title}</span><span className="block text-xs text-muted">{e.course.code}</span></> },
                { key: "batch", header: "Batch", cell: (e) => e.batch?.name ?? "—" },
                { key: "division", header: "Division", hideOnMobile: true, cell: (e) => e.division.code },
                { key: "progress", header: "Progress", cell: (e) => <Progress value={Math.round(Number(e.progressPct) || 0)} showValue={false} className="min-w-24" /> },
                { key: "status", header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
              ]}
            />
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Payments" description="Recorded against this student's enrollments." />
          <CardBody>
            <DataTable
              caption="Payments"
              rows={d.payments}
              rowKey={(p) => p.id}
              empty={{ title: "No payments", description: "Nothing has been recorded for this student." }}
              columns={[
                { key: "course", header: "Course", cell: (p) => p.enrollment.course.title },
                { key: "amount", header: "Amount", cell: (p) => <span className="tabular-nums">{p.currency} {Number(p.amount).toLocaleString("en-GB")}</span> },
                { key: "method", header: "Method", hideOnMobile: true, cell: (p) => p.method.replace(/_/g, " ") },
                { key: "date", header: "Recorded", cell: (p) => formatDate(p.createdAt) },
                { key: "status", header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Grades" description="Recent submissions and their scores." />
          <CardBody>
            <ul className="flex flex-col divide-y divide-line text-sm">
              {d.submissions.length === 0 && <li className="py-3 text-muted">No submissions yet.</li>}
              {d.submissions.slice(0, 8).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate text-ink">{s.assignment.title}</span>
                  <span className="shrink-0 tabular-nums text-muted">
                    {s.score === null ? "Not graded" : formatScore(s.score, s.assignment.maxScore)}
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Certificates and activity" description="Issued certificates, then the latest events." />
          <CardBody>
            <ul className="mb-4 flex flex-col divide-y divide-line text-sm">
              {d.certificates.length === 0 && <li className="py-3 text-muted">No certificates issued.</li>}
              {d.certificates.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate text-ink">{c.courseTitle}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-xs tabular-nums text-muted">{formatDate(c.issueDate)}</span>
                    <StatusBadge status={c.status} size="sm" />
                  </span>
                </li>
              ))}
            </ul>
            <ul className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
              {d.timeline.length === 0 && <li className="text-muted">No activity recorded.</li>}
              {d.timeline.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-ink">{t.title}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">{formatDate(t.occurredAt)}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </PortalPage>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card>
      <CardBody>
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{value}</p>
        {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      </CardBody>
    </Card>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{value}</dd>
    </div>
  );
}
