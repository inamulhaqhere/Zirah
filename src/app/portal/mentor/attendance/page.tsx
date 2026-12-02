import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import { PortalPage } from "@/components/ui";
import { DataTable, ExportCsv, StatusBadge } from "@/components/portal";
import { AttendanceGrid, type RosterEntry } from "@/components/portal/attendance-grid";
import { SessionNotes, type SessionNote } from "@/components/portal/session-notes";
import { apiGet } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";
import { sessionDisplayStatus } from "@/lib/client/session-status";

export const metadata: Metadata = { title: "Attendance" };

type Session = {
  id: string; title: string; startsAt: string; endsAt: string; status: string;
  batch: { id: string; name: string };
  course: { id: string; title: string; code: string };
  _count: { attendance: number; presence: number };
};

export default async function MentorAttendancePage({ searchParams }: { searchParams: Promise<{ session?: string }> }) {
  const query = await searchParams;
  const sessions = await apiGet<Session[]>("/api/mentor/attendance");

  const activeId = query.session;
  const active = activeId ? sessions.find((s) => s.id === activeId) : undefined;

  if (active) {
    const detail = await apiGet<{ session: Session; roster: RosterEntry[]; notes: SessionNote[] }>(`/api/mentor/attendance/${active.id}`);
    return (
      <PortalPage title="Mark attendance" description="Tap once to mark a student; you get ten seconds to undo. Anyone you leave untouched keeps the record the session computed.">
        <div className="space-y-6">
          <AttendanceGrid
            sessionId={active.id}
            session={{ title: detail.session.title, startsAt: detail.session.startsAt, status: detail.session.status, batch: detail.session.batch, course: detail.session.course }}
            roster={detail.roster}
          />
          <SessionNotes
            sessionId={active.id}
            students={detail.roster.map((entry) => entry.student)}
            initialNotes={detail.notes ?? []}
          />
        </div>
        <p className="mt-4 text-sm">
          <Link href="/portal/mentor/attendance" className="rounded text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Back to all sessions</Link>
        </p>
      </PortalPage>
    );
  }

  return (
    <PortalPage
      title="Attendance"
      description="Open a session to mark its roster. Recorded attendance per class sits below."
      actions={
        <ExportCsv
          filename={`zirah-attendance-${new Date().toISOString().slice(0, 10)}.csv`}
          headers={["Session", "Date", "Time", "Batch", "Course", "Records", "Present", "Status"]}
          rows={sessions.map((s) => [
            s.title,
            new Date(s.startsAt).toISOString().slice(0, 10),
            formatTime(s.startsAt),
            s.batch.name,
            s.course.code,
            s._count.attendance,
            s._count.presence,
            sessionDisplayStatus(s),
          ])}
        />
      }
    >
      <DataTable<Session>
        caption="Session attendance"
        rows={sessions}
        rowKey={(s) => s.id}
        empty={{ icon: CalendarCheck, title: "No sessions yet", description: "Attendance appears after your first class." }}
        columns={[
          {
            key: "session", header: "Session", sortable: true,
            cell: (s) => (
              <Link href={`/portal/mentor/attendance?session=${s.id}`} className="rounded font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                {s.title}
                <span className="block text-xs font-normal text-muted">{formatDate(s.startsAt)} · {formatTime(s.startsAt)}</span>
              </Link>
            ),
          },
          { key: "batch", header: "Batch", cell: (s) => s.batch.name },
          { key: "course", header: "Course", hideOnMobile: true, cell: (s) => s.course.code },
          { key: "records", header: "Records", cell: (s) => s._count.attendance },
          { key: "present", header: "Present", cell: (s) => s._count.presence },
          { key: "status", header: "Status", cell: (s) => <StatusBadge status={sessionDisplayStatus(s)} /> },
        ]}
      />
    </PortalPage>
  );
}
