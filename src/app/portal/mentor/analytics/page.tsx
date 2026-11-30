import type { Metadata } from "next";
import { ChartColumn } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Progress } from "@/components/ui";
import { DataTable } from "@/components/portal";
import { apiGet } from "@/lib/client/server";

export const metadata: Metadata = { title: "Analytics" };

type Row = {
  id: string; name: string; code: string; status: string;
  course: { id: string; title: string; code: string };
  students: number; attendanceRate: number | null; averageScore: number | null; progressPct: number | null; openAlerts: number;
};

const pct = (value: number | null) => (value === null ? "—" : `${Math.round(value)}%`);

export default async function MentorAnalyticsPage() {
  const rows = await apiGet<Row[]>("/api/mentor/analytics");
  return (
    <PortalPage title="Analytics" description="How each batch is doing: attendance, marks, progress and alerts.">
      <Card className="mb-6">
        <CardHeader title="By batch" description={`${rows.length} batch(es) in scope.`} />
        <CardBody>
          <DataTable<Row>
            caption="Batch analytics"
            rows={rows}
            rowKey={(r) => r.id}
            empty={{ icon: ChartColumn, title: "No data yet", description: "Analytics appear once students start attending." }}
            columns={[
              { key: "batch", header: "Batch", cell: (r) => <span className="font-medium text-ink">{r.name}<span className="block text-xs font-normal text-muted">{r.course.code} · {r.code}</span></span> },
              { key: "students", header: "Students", cell: (r) => r.students },
              {
                key: "attendance", header: "Attendance",
                cell: (r) => (r.attendanceRate === null ? "—" : (
                  <span className="flex items-center gap-2"><Progress value={r.attendanceRate} className="w-24" /><span className="text-xs text-muted">{pct(r.attendanceRate)}</span></span>
                )),
              },
              {
                key: "progress", header: "Progress", hideOnMobile: true,
                cell: (r) => (r.progressPct === null ? "—" : (
                  <span className="flex items-center gap-2"><Progress value={r.progressPct} className="w-24" /><span className="text-xs text-muted">{pct(r.progressPct)}</span></span>
                )),
              },
              { key: "score", header: "Avg score", cell: (r) => (r.averageScore === null ? "—" : r.averageScore.toFixed(1)) },
              { key: "alerts", header: "Open alerts", cell: (r) => r.openAlerts },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}
