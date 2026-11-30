import type { Metadata } from "next";
import { CalendarDays, ClipboardCheck, FlaskConical, TriangleAlert, Users } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { DataTable, StatusBadge, type Column } from "@/components/portal";
import { apiGet } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Overview" };

type Session = { id: string; title: string; startsAt: string; endsAt: string; status: string; batch: { id: string; name: string }; course: { id: string; title: string } };
type Overview = {
  batches: { id: string; name: string; code: string; status: string; course: { title: string; code: string }; _count: { enrollments: number }; myRole: string }[];
  upcomingSessions: Session[];
  pendingSubmissions: number;
  pendingLabs: number;
  openAlerts: number;
};

export default async function MentorOverviewPage() {
  const data = await apiGet<Overview>("/api/mentor/overview");
  return (
    <PortalPage title="Mentor overview" description="Your batches, today's teaching and what needs attention.">
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Users} label="My batches" value={data.batches.length} />
        <Stat icon={ClipboardCheck} label="Submissions to grade" value={data.pendingSubmissions} />
        <Stat icon={FlaskConical} label="Labs to review" value={data.pendingLabs} />
        <Stat icon={TriangleAlert} label="Open alerts" value={data.openAlerts} tone="danger" />
      </div>

      <Card className="mb-6">
        <CardHeader title="Upcoming sessions" description="Next classes across your batches." />
        <CardBody>
          <DataTable<Session>
            caption="Upcoming sessions"
            rows={data.upcomingSessions}
            rowKey={(s) => s.id}
            empty={{ icon: CalendarDays, title: "No sessions scheduled" }}
            columns={sessionColumns}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="My batches" description="Courses you teach and how many students are enrolled." />
        <CardBody>
          <DataTable
            caption="My batches"
            rows={data.batches}
            rowKey={(b) => b.id}
            empty={{ title: "You are not assigned to a batch yet" }}
            columns={[
              { key: "name", header: "Batch", cell: (b) => <span className="font-medium text-ink">{b.name}<span className="block text-xs font-normal text-muted">{b.code}</span></span> },
              { key: "course", header: "Course", cell: (b) => b.course.title },
              { key: "students", header: "Students", cell: (b) => b._count.enrollments },
              { key: "role", header: "Role", cell: (b) => <Badge variant="neutral">{b.myRole}</Badge> },
              { key: "status", header: "Status", cell: (b) => <Badge variant={b.status === "ACTIVE" ? "green" : "neutral"}>{b.status}</Badge> },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}

const sessionColumns: Column<Session>[] = [
  { key: "when", header: "When", cell: (s) => <span className="font-medium text-ink">{formatDate(s.startsAt)}<span className="block text-xs font-normal text-muted">{formatTime(s.startsAt)}–{formatTime(s.endsAt)}</span></span> },
  { key: "class", header: "Class", cell: (s) => s.title },
  { key: "batch", header: "Batch", hideOnMobile: true, cell: (s) => s.batch.name },
  { key: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
];

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Users; label: string; value: number; tone?: "danger" }) {
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        <span className={tone === "danger" ? "flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600" : "flex size-11 items-center justify-center rounded-full bg-mist text-brand"}>
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="flex flex-col">
          <span className="text-2xl font-semibold text-ink">{value}</span>
          <span className="text-sm text-muted">{label}</span>
        </span>
      </CardBody>
    </Card>
  );
}
