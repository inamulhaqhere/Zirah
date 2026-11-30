import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { PortalPage } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { apiGet } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Attendance" };

type Session = {
  id: string; title: string; startsAt: string; endsAt: string; status: string;
  batch: { id: string; name: string };
  course: { id: string; title: string; code: string };
  _count: { attendance: number; presence: number };
};

export default async function MentorAttendancePage() {
  const sessions = await apiGet<Session[]>("/api/mentor/attendance");
  return (
    <PortalPage title="Attendance" description="Recorded attendance per class, most recent first.">
      <DataTable<Session>
        caption="Session attendance"
        rows={sessions}
        rowKey={(s) => s.id}
        empty={{ icon: CalendarCheck, title: "No sessions yet", description: "Attendance appears after your first class." }}
        columns={[
          {
            key: "session", header: "Session",
            cell: (s) => (
              <span className="font-medium text-ink">
                {s.title}
                <span className="block text-xs font-normal text-muted">{formatDate(s.startsAt)} · {formatTime(s.startsAt)}</span>
              </span>
            ),
          },
          { key: "batch", header: "Batch", cell: (s) => s.batch.name },
          { key: "course", header: "Course", hideOnMobile: true, cell: (s) => s.course.code },
          { key: "records", header: "Records", cell: (s) => s._count.attendance },
          { key: "present", header: "Present", cell: (s) => s._count.presence },
          { key: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
        ]}
      />
    </PortalPage>
  );
}
