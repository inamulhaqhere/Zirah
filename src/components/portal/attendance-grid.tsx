"use client";

// One class, one screen: the roster with Present / Late / Absent per student and
// a single Save. Writes go to POST /api/attendance/manual, which recalculates the
// record; a student who is left untouched keeps whatever the session computed.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardBody, CardHeader, cn } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";
import { formatDate, formatTime } from "@/lib/client/format";

export type RosterEntry = {
  student: { id: string; firstName: string; lastName: string; email: string };
  enrollmentId: string;
  record: { id: string; status: string; method: string; presentSeconds: number } | null;
};

type Mark = "PRESENT" | "LATE" | "ABSENT";

const MARKS: { value: Mark; label: string; hint: string }[] = [
  { value: "PRESENT", label: "Present", hint: "Attended the full session" },
  { value: "LATE", label: "Late", hint: "Joined after the grace period" },
  { value: "ABSENT", label: "Absent", hint: "Did not attend" },
];

export function AttendanceGrid(props: {
  sessionId: string;
  session: { title: string; startsAt: string; status: string; batch: { name: string }; course: { title: string } };
  roster: RosterEntry[];
}) {
  const router = useRouter();
  const [marks, setMarks] = useState<Record<string, Mark | undefined>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [reason, setReason] = useState("Marked by mentor after the class");

  const chosen = Object.entries(marks).filter(([, v]) => v) as [string, Mark][];

  async function save() {
    setPending(true);
    setError(null);
    setDone(null);
    try {
      for (const [studentId, status] of chosen) {
        await apiSend("/api/attendance/manual", "POST", { sessionId: props.sessionId, studentId, status, reason });
      }
      setDone(`Saved attendance for ${chosen.length} ${chosen.length === 1 ? "student" : "students"}.`);
      setMarks({});
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title={props.session.title}
        description={`${props.session.course.title} · ${props.session.batch.name} · ${formatDate(props.session.startsAt)} at ${formatTime(props.session.startsAt)}`}
        actions={<span className="text-xs tabular-nums text-muted">{props.roster.length} enrolled</span>}
      />
      <CardBody className="p-0">
        {props.roster.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted">No students are enrolled in this batch yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {props.roster.map((entry) => {
              const current = marks[entry.student.id] ?? (entry.record?.status as Mark | undefined);
              const name = `${entry.student.firstName} ${entry.student.lastName}`;
              return (
                <li key={entry.student.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{name}</p>
                    <p className="truncate text-xs text-muted">{entry.student.email}</p>
                  </div>
                  <div role="group" aria-label={`Attendance for ${name}`} className="flex shrink-0 gap-1 rounded-full border border-line bg-surface-2 p-1">
                    {MARKS.map((mark) => {
                      const active = current === mark.value;
                      return (
                        <button
                          key={mark.value}
                          type="button"
                          title={mark.hint}
                          aria-pressed={active}
                          onClick={() => setMarks((prev) => ({ ...prev, [entry.student.id]: mark.value }))}
                          className={cn(
                            "rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1",
                            active ? (mark.value === "ABSENT" ? "bg-red text-white" : mark.value === "LATE" ? "bg-warning-500 text-ink" : "bg-accent text-accent-fg") : "text-muted hover:bg-line/60 hover:text-ink",
                          )}
                        >
                          {mark.label}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-line px-5 py-4">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted">
            Reason for changes
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-card border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          <p className="text-xs tabular-nums text-muted">
            {chosen.length === 0 ? "Nothing changed yet." : `${chosen.length} marked, not saved.`}
          </p>
          <div className="flex items-center gap-3">
            {done && <span role="status" className="text-xs text-accent">{done}</span>}
            <Button type="button" onClick={() => void save()} disabled={pending || chosen.length === 0}>
              {pending ? "Saving…" : "Save attendance"}
            </Button>
          </div>
        </div>
        {error && <p role="alert" className="border-t border-line bg-red-50 px-5 py-3 text-sm text-red">{error}</p>}
      </CardBody>
    </Card>
  );
}
