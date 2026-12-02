import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { BookOpen, ClipboardCheck, TriangleAlert, Users } from "lucide-react";
import { PortalPage, StatCard, Card, CardHeader, CardBody, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";

type Overview = {
  users: { byRole: Record<string, number>; total: number; activeStudents: number };
  courses: { byStatus: Record<string, number>; total: number };
  enrollments: { byStatus: Record<string, number>; total: number; completionRatePct: number | null };
  attendance: { records: number; avgRatio: number | null; byStatus: Record<string, number> } | null;
  openAlerts: { bySeverity: Record<string, number>; total: number };
  pendingGrading: number;
  payments: { status: string; count: number; total: number | null; currency: string }[];
  inquiries: { byStatus: Record<string, number>; open: number };
};

export default async function AdminOverviewPage() {
  await requireAdminPage("/admin");
  const result = await load<Overview>("/api/admin/reports/overview");
  if (!result.ok) return <PageLoadError title="Overview" error={result.error} />;
  const report = result.data;
  return (
    <PortalPage title="Overview" description="Live operational picture of the academy, scoped to your divisions.">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Active students" value={report.users.activeStudents} icon={Users} className="animate-rise" />
        <StatCard label="Published courses" value={report.courses.byStatus.PUBLISHED ?? 0} icon={BookOpen} className="animate-rise stagger-1" />
        <StatCard label="Open interventions" value={report.openAlerts.total} icon={TriangleAlert} className="animate-rise stagger-2" />
        <StatCard label="Awaiting grading" value={report.pendingGrading} icon={ClipboardCheck} className="animate-rise stagger-3" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader as="h2" title="Enrollments" description={`${report.enrollments.total} total · ${report.enrollments.completionRatePct == null ? "nothing finished yet" : `${report.enrollments.completionRatePct}% completion`}`} />
          <CardBody>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {Object.entries(report.enrollments.byStatus).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between rounded-card border border-line px-3 py-2">
                  <dt className="text-muted">{status.replace(/_/g, " ")}</dt>
                  <dd className="font-semibold text-ink">{count}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader as="h2" title="Attendance" description={report.attendance ? `${report.attendance.records} settled records` : "No attendance settled yet"} />
          <CardBody>
            {report.attendance ? (
              <>
                <p className="text-3xl font-semibold text-ink">{report.attendance.avgRatio === null ? "—" : `${Math.round(report.attendance.avgRatio * 100)}%`}</p>
                <p className="text-sm text-muted">average verified presence ratio</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(report.attendance.byStatus).map(([status, count]) => (
                    <Badge key={status} variant="neutral">{status}: {count}</Badge>
                  ))}
                </div>
              </>
            ) : <p className="text-sm text-muted">Attendance appears after a mentor ends a live class.</p>}
          </CardBody>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader as="h2" title="Recorded payments" description="Manual records of external payments. No payment gateway is connected." />
        <CardBody>
          <DataTable
            caption="Recorded payments by status"
            rows={report.payments}
            rowKey={(p) => p.status}
            columns={[
              { key: "status", header: "Status", cell: (p) => p.status },
              { key: "count", header: "Records", cell: (p) => p.count },
              { key: "total", header: "Total", cell: (p) => `${p.total ?? 0} ${p.currency}` },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}
