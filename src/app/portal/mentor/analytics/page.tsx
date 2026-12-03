import type { Metadata } from "next";
import Link from "next/link";
import { ChartColumn, TriangleAlert, Users } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Progress, FigureStrip, BarList, ColumnTrend, Badge } from "@/components/ui";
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

  const learners = rows.reduce((sum, row) => sum + row.students, 0);
  const weighted = rows.filter((row) => row.attendanceRate !== null && row.students > 0);
  const learnerWeight = weighted.reduce((sum, row) => sum + row.students, 0);
  const attendance = learnerWeight > 0 ? weighted.reduce((sum, row) => sum + (row.attendanceRate ?? 0) * row.students, 0) / learnerWeight : null;
  const lowAttendance = rows.filter((row) => row.attendanceRate !== null && row.attendanceRate < 75).length;
  const scored = rows.filter((row) => row.averageScore !== null);

  const attendanceBars = [...rows]
    .filter((row) => row.attendanceRate !== null)
    .sort((a, b) => (b.attendanceRate ?? 0) - (a.attendanceRate ?? 0))
    .slice(0, 6)
    .map((row) => ({
      label: row.name,
      value: Math.round(row.attendanceRate ?? 0),
      suffix: "%",
      hint: `${row.students} ${row.students === 1 ? "learner" : "learners"} · ${row.course.code}`,
    }));

  const scoreColumns = scored
    .slice(0, 8)
    .map((row) => ({ label: row.code, value: Math.round(row.averageScore ?? 0), suffix: "" }));

  return (
    <PortalPage
      title="Analytics"
      description="How each batch is doing: attendance, marks, progress and alerts."
      actions={
        <Link href="/portal/mentor/students" className="text-sm font-medium text-accent hover:underline">
          Learner roster
        </Link>
      }
    >
      <FigureStrip
        className="mb-7"
        items={[
          { label: "Batches", value: String(rows.length), note: "in your scope" },
          { label: "Learners", value: String(learners), note: "enrolled across them", icon: Users },
          { label: "Attendance", value: pct(attendance), note: "weighted by batch size" },
          {
            label: "Below 75%",
            value: String(lowAttendance),
            note: lowAttendance === 0 ? "all batches healthy" : lowAttendance === 1 ? "batch needs a look" : "batches need a look",
            attention: lowAttendance > 0,
            icon: TriangleAlert,
          },
        ]}
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Attendance by batch" description="Share of settled classes each batch attended." />
          <CardBody>
            <BarList label="Attendance rate by batch" items={attendanceBars} max={100} emptyText="Attendance appears once a class is marked." />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Average score" description="Mean marked score per batch, out of 100." />
          <CardBody>
            <ColumnTrend label="Average score by batch" points={scoreColumns} average={scored.length > 0 ? scored.reduce((sum, row) => sum + (row.averageScore ?? 0), 0) / scored.length : null} />
            <p className="mt-3 text-xs text-muted">Dashed line is your average across batches with marked work.</p>
          </CardBody>
        </Card>
      </div>

      <Card>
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
                  <span className="flex items-center gap-2"><Progress value={r.attendanceRate} showValue={false} className="w-24" /><span className="text-xs text-muted tabular-nums">{pct(r.attendanceRate)}</span></span>
                )),
              },
              {
                key: "progress", header: "Progress", hideOnMobile: true,
                cell: (r) => (r.progressPct === null ? "—" : (
                  <span className="flex items-center gap-2"><Progress value={r.progressPct} showValue={false} className="w-24" /><span className="text-xs text-muted tabular-nums">{pct(r.progressPct)}</span></span>
                )),
              },
              { key: "score", header: "Avg score", cell: (r) => (r.averageScore === null ? "—" : r.averageScore.toFixed(1)) },
              {
                key: "alerts",
                header: "Open alerts",
                cell: (r) => (r.openAlerts > 0 ? <Badge variant="amber">{r.openAlerts}</Badge> : <span className="text-muted">0</span>),
              },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}
