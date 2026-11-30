import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { PortalPage } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { apiGet } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Schedule" };

type Session = {
  id: string; title: string; startsAt: string; endsAt: string; status: string; meetingUrl: string | null;
  batch: { id: string; name: string; code: string };
  course: { id: string; title: string; code: string };
};

export default async function MentorSchedulePage() {
  const sessions = await apiGet<Session[]>("/api/mentor/schedule");
  return (
    <PortalPage title="Schedule" description="Everything you are teaching from today onwards.">
      <DataTable<Session>
        caption="My teaching schedule"
        rows={sessions}
        rowKey={(s) => s.id}
        empty={{ icon: CalendarDays, title: "Nothing scheduled", description: "New sessions show up here as soon as they are planned." }}
        columns={[
          {
            key: "when", header: "When",
            cell: (s) => (
              <span className="font-medium text-ink">
                {formatDate(s.startsAt)}
                <span className="block text-xs font-normal text-muted">{formatTime(s.startsAt)} – {formatTime(s.endsAt)}</span>
              </span>
            ),
          },
          { key: "class", header: "Class", cell: (s) => s.title },
          { key: "batch", header: "Batch", cell: (s) => <span>{s.batch.name}<span className="block text-xs text-muted">{s.batch.code}</span></span> },
          { key: "course", header: "Course", hideOnMobile: true, cell: (s) => s.course.code },
          { key: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
          {
            key: "join", header: "Join", className: "whitespace-nowrap",
            cell: (s) => (s.meetingUrl
              ? <a href={s.meetingUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand underline-offset-4 hover:underline">Open room</a>
              : <span className="text-sm text-muted">—</span>),
          },
        ]}
      />
    </PortalPage>
  );
}
