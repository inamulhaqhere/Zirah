import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { PortalPage } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { JoinSessionLink } from "@/components/portal/student/join-session-link";
import { dateAttributes, formatDay, formatTime, formatWeekday, personName, toDate } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { courseLabel, type SessionItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Schedule" };

export default function SchedulePage() {
  return (
    <Deferred>
      <Schedule />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Schedule() {
  const user = await sessionUser();
  const result = await load<unknown[]>("/api/student/schedule");
  const timeZone = user?.timezone ?? null;

  const sessions: SessionItem[] = result.ok
    ? rowsOf<SessionItem>(result.data)
        .filter((session) => session?.startsAt)
        .sort((a, b) => (toDate(a.startsAt)?.getTime() ?? 0) - (toDate(b.startsAt)?.getTime() ?? 0))
    : [];

  return (
    <PortalPage title="Schedule" description="Your live classes, shown in the time zone set on your profile.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : (
        <DataTable
          caption="Upcoming and past classes"
          rows={sessions}
          rowKey={(row, index) => row.id ?? String(index)}
          columns={columns(timeZone)}
          empty={{
            icon: CalendarDays,
            title: "No classes scheduled",
            description: "Sessions appear here as soon as your mentor schedules them.",
          }}
        />
      )}
    </PortalPage>
  );
}

function columns(timeZone: string | null): Column<SessionItem>[] {
  return [
    {
      key: "day",
      header: "Day",
      cell: (row) => (
        <div className="flex flex-col">
          <span className="font-medium text-ink">{formatWeekday(row.startsAt, timeZone)}</span>
          <span className="text-muted">
            <time {...dateAttributes(row.startsAt)}>{formatDay(row.startsAt, timeZone)}</time>
          </span>
        </div>
      ),
    },
    {
      key: "time",
      header: "Time",
      className: "whitespace-nowrap",
      cell: (row) => (
        <span>
          <time {...dateAttributes(row.startsAt)}>{formatTime(row.startsAt, timeZone)}</time>
          {toDate(row.endsAt) && <> – {formatTime(row.endsAt, timeZone)}</>}
        </span>
      ),
    },
    { key: "class", header: "Class", cell: (row) => <span className="font-medium text-ink">{row.title || courseLabel(row)}</span> },
    { key: "course", header: "Course", hideOnMobile: true, cell: (row) => courseLabel(row) },
    { key: "mentor", header: "Mentor", hideOnMobile: true, cell: (row) => (row.mentor ? personName(row.mentor) : "—") },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    { key: "join", header: "Join", className: "whitespace-nowrap", cell: (row) => <JoinSessionLink session={row} /> },
  ];
}
