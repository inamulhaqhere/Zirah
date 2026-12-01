import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { BarChart3 } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge, Progress } from "@/components/ui";
import { DataTable, PageLoadError, StatusBadge } from "@/components/portal";
import { load } from "@/lib/client/server";
import { formatDate, formatMoney } from "@/lib/client/format";

export const metadata: Metadata = { title: "Reports" };

type Scope = { divisionIds: string[] | null };
type Overview = {
  scope: Scope;
  users: { total: number; activeStudents: number; byRole: Record<string, number> };
  courses: { total: number; byStatus: Record<string, number> };
  enrollments: { total: number; completionRatePct: number | null };
  attendance: { records: number; avgRatio: number | null } | null;
  openAlerts: { total: number };
  pendingGrading: number;
  payments: { status: string; count: number; total: number | null; currency: string | null }[];
  inquiries: { open: number };
};
type Intervention = {
  total: number; open: { total: number; byType: Record<string, number> };
  avgResolutionHours: number | null;
  byCourse: { courseId: string; title: string; code: string; open: number; high: number }[];
  recentOpen: { id: string; type: string; severity: string; status: string; createdAt: string; student: { firstName: string; lastName: string }; course: { title: string } | null }[];
};
type Mentor = { id: string; firstName: string; lastName: string; divisionCode: string | null; students: number; courses: number; teachingConsistencyPct: number | null; avgSessionsPerWeek: number | null; attendanceMarkedPct: number | null; feedbackGiven: number };
type Mentors = { data: Mentor[]; total: number };
type CourseRow = { id: string; code: string; title: string; status: string; enrollments: number; active: number; completed: number; completionPct: number | null; avgCompletedGrade: number | null; revenueRecorded: number | null; currency: string };
type Courses = { data: CourseRow[]; summary: { enrollments: number; completed: number; revenueRecorded: number } };

export default async function AdminReportsPage() {
  await requireAdminPage("/admin/reports");
  const [overviewLoad, interventionsLoad, mentorsLoad, coursesLoad] = await Promise.all([
    load<Overview>("/api/admin/reports/overview"),
    load<Intervention>("/api/admin/reports/interventions"),
    load<Mentors>("/api/admin/reports/mentors"),
    load<Courses>("/api/admin/reports/courses"),
  ]);
  if (!overviewLoad.ok) return <PageLoadError title="Reports" error={overviewLoad.error} />;
  if (!interventionsLoad.ok) return <PageLoadError title="Reports" error={interventionsLoad.error} />;
  if (!mentorsLoad.ok) return <PageLoadError title="Reports" error={mentorsLoad.error} />;
  if (!coursesLoad.ok) return <PageLoadError title="Reports" error={coursesLoad.error} />;
  const overview = overviewLoad.data;
  const interventions = interventionsLoad.data;
  const mentors = mentorsLoad.data;
  const courses = coursesLoad.data;

  return (
    <PortalPage title="Reports" description="Live operational numbers for your divisions.">
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Users" value={overview.users.total} hint={`${overview.users.activeStudents} active students`} />
        <Metric label="Courses" value={overview.courses.total} hint={`${overview.enrollments.total} enrollments`} />
        <Metric label="Attendance" value={overview.attendance?.avgRatio == null ? "—" : `${Math.round(Number(overview.attendance.avgRatio) * 100)}%`} hint={`${overview.attendance?.records ?? 0} records`} />
        <Metric label="Open alerts" value={overview.openAlerts.total} hint={`${overview.pendingGrading} to grade`} />
      </div>

      <Card className="mb-6">
        <CardHeader title="Interventions" description={`${interventions.open.total} open · average resolution ${interventions.avgResolutionHours == null ? "—" : `${Math.round(interventions.avgResolutionHours)}h`}`} />
        <CardBody>
          <DataTable
            caption="Open alerts by course"
            rows={interventions.byCourse}
            rowKey={(r) => r.courseId}
            empty={{ title: "No open alerts" }}
            columns={[
              { key: "course", header: "Course", cell: (r) => `${r.code} — ${r.title}` },
              { key: "open", header: "Open", cell: (r) => r.open },
              { key: "high", header: "High severity", cell: (r) => r.high },
            ]}
          />
        </CardBody>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Mentors" description={`${mentors.total} mentor(s) in scope.`} />
        <CardBody>
          <DataTable<Mentor>
            caption="Mentor performance"
            rows={mentors.data}
            rowKey={(m) => m.id}
            empty={{ title: "No mentors" }}
            columns={[
              { key: "mentor", header: "Mentor", cell: (m) => <span className="font-medium text-ink">{m.firstName} {m.lastName}<span className="block text-xs font-normal text-muted">{m.divisionCode ?? "—"}</span></span> },
              { key: "students", header: "Students", cell: (m) => m.students },
              { key: "courses", header: "Courses", hideOnMobile: true, cell: (m) => m.courses },
              { key: "consistency", header: "Teaching consistency", cell: (m) => (m.teachingConsistencyPct == null ? "—" : <span className="flex items-center gap-2"><Progress value={m.teachingConsistencyPct} className="w-20" /><span className="text-xs text-muted">{Math.round(m.teachingConsistencyPct)}%</span></span>) },
              { key: "feedback", header: "Feedback", hideOnMobile: true, cell: (m) => m.feedbackGiven },
            ]}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Courses" description={`${courses.summary.enrollments} enrollments · ${courses.summary.completed} completed · ${formatMoney(String(courses.summary.revenueRecorded), "PKR")} recorded`} />
        <CardBody>
          <DataTable<CourseRow>
            caption="Course performance"
            rows={courses.data}
            rowKey={(c) => c.id}
            empty={{ icon: BarChart3, title: "No courses" }}
            columns={[
              { key: "course", header: "Course", cell: (c) => <span className="font-medium text-ink">{c.title}<span className="block text-xs font-normal text-muted">{c.code}</span></span> },
              { key: "status", header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
              { key: "enrol", header: "Enrolled", cell: (c) => c.enrollments },
              { key: "active", header: "Active", hideOnMobile: true, cell: (c) => c.active },
              { key: "completion", header: "Completion", cell: (c) => (c.completionPct == null ? "—" : `${Math.round(c.completionPct)}%`) },
              { key: "grade", header: "Avg grade", hideOnMobile: true, cell: (c) => (c.avgCompletedGrade == null ? "—" : c.avgCompletedGrade.toFixed(1)) },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}

function Metric({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <Card>
      <CardBody>
        <p className="text-sm text-muted">{label}</p>
        <p className="text-2xl font-semibold text-ink">{value}</p>
        <p className="mt-1 text-xs text-muted">{hint}</p>
      </CardBody>
    </Card>
  );
}
