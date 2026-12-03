import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { PortalPage, StatCard, ButtonLink } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { dateAttributes, formatDate, formatMinutes, formatTime, labelize, num, toDate } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { courseLabel, type AttendanceRow } from "@/lib/client/student";

export const metadata: Metadata = { title: "Attendance" };

export default function AttendancePage() {
  return (
    <Deferred>
      <Attendance />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Attendance() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown[]>("/api/student/attendance");

  const rows: AttendanceRow[] = result.ok
    ? rowsOf<AttendanceRow>(result.data).sort((a, b) => (toDate(b.session?.startsAt ?? b.startsAt)?.getTime() ?? 0) - (toDate(a.session?.startsAt ?? a.startsAt)?.getTime() ?? 0))
    : [];

  const count = (status: string) => rows.filter((row) => row.status === status).length;

  // Consistency: how many of the most recent classes they joined, and the run
  // they are on. Late still counts as showing up.
  const joined = (status: string) => status === "PRESENT" || status === "LATE" || status === "PARTIAL";
  let streak = 0;
  for (const row of rows) {
    if (!joined(row.status)) break;
    streak += 1;
  }
  const cutoff = Date.now() - 30 * 86_400_000;
  const recent = rows.filter((row) => {
    const start = toDate(row.session?.startsAt ?? row.startsAt);
    return start ? start.getTime() >= cutoff : false;
  });
  const recentRate = recent.length > 0 ? Math.round((recent.filter((row) => joined(row.status)).length / recent.length) * 100) : null;

  return (
    <PortalPage
      title="Attendance"
      description="Every class on record, with the time you attended."
      actions={<ButtonLink href="/portal/student/attendance/appeals" variant="secondary" size="sm">Request a correction</ButtonLink>}
    >
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Sessions on record" value={rows.length} icon={CalendarCheck} />
            <StatCard label="Present" value={count("PRESENT")} />
            <StatCard label="Late or partial" value={count("LATE") + count("PARTIAL")} />
            <StatCard label="Absent" value={count("ABSENT")} />
            <StatCard
              label="Current streak"
              value={streak === 0 ? "—" : String(streak)}
              hint={streak === 0 ? "Join the next class to start one." : `${streak === 1 ? "class" : "classes"} in a row you showed up for.`}
            />
            <StatCard
              label="Last 30 days"
              value={recentRate === null ? "—" : `${recentRate}%`}
              hint={recent.length === 0 ? "No classes in the last 30 days." : `Joined ${recent.filter((row) => joined(row.status)).length} of ${recent.length}.`}
            />
          </div>
          <DataTable
            caption="Your attendance"
            rows={rows}
            rowKey={(row, index) => row.id ?? String(index)}
            columns={columns(timeZone)}
            empty={{ title: "No attendance yet", description: "Attendance is recorded automatically when you join a live class." }}
          />
        </div>
      )}
    </PortalPage>
  );
}

function columns(timeZone: string | null): Column<AttendanceRow>[] {
  const start = (row: AttendanceRow) => row.session?.startsAt ?? row.startsAt;
  return [
    {
      key: "date",
      header: "Date",
      cell: (row) => (start(row) ? <time {...dateAttributes(start(row))}>{formatDate(start(row), timeZone)}</time> : "—"),
    },
    { key: "time", header: "Time", hideOnMobile: true, cell: (row) => (start(row) ? formatTime(start(row), timeZone) : "—") },
    { key: "class", header: "Class", cell: (row) => <span className="font-medium text-ink">{row.session?.title || row.title || courseLabel(row)}</span> },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    { key: "attended", header: "Time attended", className: "whitespace-nowrap", cell: (row) => (num(row.presentSeconds) > 0 ? formatMinutes(num(row.presentSeconds) / 60) : "—") },
    { key: "method", header: "Marked", hideOnMobile: true, cell: (row) => (row.method ? labelize(row.method) : "—") },
  ];
}
