import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { DataTable, StatusBadge, PageLoadError } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDate, formatPercent, formatScore } from "@/lib/client/format";

export const metadata: Metadata = { title: "Student" };

type Detail = {
  profile: { id: string; firstName: string; lastName: string; email: string; status: string; timezone: string | null; createdAt: string };
  enrollments: { id: string; status: string; progressPct: string | number; course: { title: string; code: string }; batch: { id: string; name: string } | null }[];
  submissions: { id: string; score: string | null; submittedAt: string; assignment: { title: string; maxScore: number } }[];
  alerts: { id: string; type: string; severity: string; status: string; createdAt: string }[];
  feedback: { id: string; comment: string; createdAt: string; author: { firstName: string; lastName: string } }[];
  timeline: { id: string; title: string; occurredAt: string }[];
  attendanceRate: number | null;
};

export default async function MentorStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await load<Detail>(`/api/mentor/students/${id}`);
  // Only a genuine 404 is "student not found"; a 403, 500 or network error must say so
  // instead of blaming the record.
  if (!result.ok) {
    if (result.error.status === 404) notFound();
    return <PageLoadError title="Student" error={result.error} />;
  }
  const data = result.data;
  return (
    <PortalPage
      title={`${data.profile.firstName} ${data.profile.lastName}`}
      description={`${data.profile.email} · joined ${formatDate(data.profile.createdAt)}`}
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card><CardBody><p className="text-sm text-muted">Attendance</p><p className="text-2xl font-semibold text-ink">{data.attendanceRate === null ? "—" : formatPercent(data.attendanceRate)}</p></CardBody></Card>
        <Card><CardBody><p className="text-sm text-muted">Enrollments</p><p className="text-2xl font-semibold text-ink">{data.enrollments.length}</p></CardBody></Card>
        <Card><CardBody><p className="text-sm text-muted">Open alerts</p><p className="text-2xl font-semibold text-ink">{data.alerts.filter((a) => a.status === "OPEN" || a.status === "UNDER_REVIEW").length}</p></CardBody></Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Enrollments" />
        <CardBody>
          <DataTable
            caption="Enrollments"
            rows={data.enrollments}
            rowKey={(e) => e.id}
            empty={{ title: "No enrollments" }}
            columns={[
              { key: "course", header: "Course", cell: (e) => <span className="font-medium text-ink">{e.course.title}<span className="block text-xs font-normal text-muted">{e.course.code}</span></span> },
              { key: "batch", header: "Batch", cell: (e) => e.batch?.name ?? "—" },
              { key: "progress", header: "Progress", cell: (e) => `${Math.round(Number(e.progressPct))}%` },
              { key: "status", header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
            ]}
          />
        </CardBody>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Recent submissions" />
        <CardBody>
          <DataTable
            caption="Submissions"
            rows={data.submissions}
            rowKey={(s) => s.id}
            empty={{ title: "Nothing submitted yet" }}
            columns={[
              { key: "assignment", header: "Assignment", cell: (s) => s.assignment.title },
              { key: "submitted", header: "Submitted", cell: (s) => formatDate(s.submittedAt) },
              { key: "score", header: "Score", cell: (s) => (s.score === null || s.score === undefined ? <Badge variant="amber">Pending</Badge> : formatScore(s.score, s.assignment.maxScore)) },
            ]}
          />
        </CardBody>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Give feedback" description="Shared with the student and their academic manager." />
        <CardBody>
          <JsonForm
            path="/api/mentor/feedback"
            submitLabel="Send feedback"
            fields={[
              { name: "studentId", label: "Student ID", defaultValue: data.profile.id, required: true },
              { name: "category", label: "Type", type: "select", options: [{ value: "FEEDBACK", label: "Feedback" }, { value: "PRAISE", label: "Praise" }, { value: "CONCERN", label: "Concern" }, { value: "IMPROVEMENT", label: "Improvement" }] },
              { name: "message", label: "Comment", type: "textarea", required: true },
            ]}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Feedback history" />
        <CardBody>
          {data.feedback.length === 0 ? (
            <p className="text-sm text-muted">No feedback recorded yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {data.feedback.map((f) => (
                <li key={f.id} className="rounded-xl border border-line p-4">
                  <p className="text-sm text-ink">{f.comment}</p>
                  <p className="mt-1 text-xs text-muted">{f.author.firstName} {f.author.lastName} · {formatDate(f.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </PortalPage>
  );
}
