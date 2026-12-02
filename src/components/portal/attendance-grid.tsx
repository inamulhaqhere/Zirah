"use client";

// One class, one screen: the roster with Present / Late / Absent per student.
// A single tap saves the mark straight away and offers a short undo window, so a
// mentor can finish the roster between sessions without a second "Save" step.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardBody, CardHeader, cn } from "@/components/ui";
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

const UNDO_SECONDS = 10;
const MARK_REASON = "Marked from the class roster.";
const UNDO_REASON = "Undo of a roster mark.";

type UndoState = {
  studentId: string;
  name: string;
  status: Mark;
  previous: { status: Mark | null; recordId: string | null };
  recordId: string;
};

export function AttendanceGrid(props: {
  sessionId: string;
  session: { title: string; startsAt: string; status: string; batch: { name: string }; course: { title: string } };
  roster: RosterEntry[];
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<Record<string, { status: Mark; recordId: string }>>(() => {
    const initial: Record<string, { status: Mark; recordId: string }> = {};
    for (const entry of props.roster) {
      if (entry.record) initial[entry.student.id] = { status: entry.record.status as Mark, recordId: entry.record.id };
    }
    return initial;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(UNDO_SECONDS);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  function clearTimers() {
    if (timer.current) clearTimeout(timer.current);
    if (ticker.current) clearInterval(ticker.current);
    timer.current = null;
    ticker.current = null;
  }

  useEffect(() => clearTimers, []);

  function openUndo(next: UndoState) {
    clearTimers();
    setUndo(next);
    setSecondsLeft(UNDO_SECONDS);
    ticker.current = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    timer.current = setTimeout(() => {
      clearTimers();
      setUndo(null);
    }, UNDO_SECONDS * 1000);
  }

  async function saveMark(entry: RosterEntry, status: Mark) {
    const name = `${entry.student.firstName} ${entry.student.lastName}`;
    const previous = saved[entry.student.id] ?? { status: null, recordId: null };
    if (previous.status === status) return;
    setError(null);
    setSavingId(entry.student.id);
    setSaved((prev) => ({
      ...prev,
      [entry.student.id]: { status, recordId: previous.recordId ?? "" },
    }));
    try {
      const created = await apiSend<{ id: string }>("/api/attendance/manual", "POST", {
        sessionId: props.sessionId,
        studentId: entry.student.id,
        status,
        reason: MARK_REASON,
      });
      setSaved((prev) => ({ ...prev, [entry.student.id]: { status, recordId: created.id } }));
      openUndo({ studentId: entry.student.id, name, status, previous, recordId: created.id });
    } catch (err) {
      setSaved((prev) => {
        const next = { ...prev };
        if (previous.status && previous.recordId) next[entry.student.id] = { status: previous.status, recordId: previous.recordId };
        else delete next[entry.student.id];
        return next;
      });
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  }

  async function undoLast() {
    if (!undo) return;
    const target = undo;
    clearTimers();
    setUndo(null);
    setSavingId(target.studentId);
    setError(null);
    try {
      if (target.previous.status) {
        await apiSend("/api/attendance/manual", "POST", {
          sessionId: props.sessionId,
          studentId: target.studentId,
          status: target.previous.status,
          reason: UNDO_REASON,
        });
        setSaved((prev) => ({
          ...prev,
          [target.studentId]: { status: target.previous.status as Mark, recordId: target.previous.recordId ?? target.recordId },
        }));
      } else {
        await apiSend(`/api/attendance/${target.recordId}/undo`, "DELETE");
        setSaved((prev) => {
          const next = { ...prev };
          delete next[target.studentId];
          return next;
        });
      }
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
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
          <>
            <p className="border-b border-line px-5 py-3 text-xs text-muted">
              Tap a mark to save it — one tap, with {UNDO_SECONDS} seconds to undo.
            </p>
            <ul className="divide-y divide-line">
              {props.roster.map((entry) => {
                const current = saved[entry.student.id]?.status;
                const name = `${entry.student.firstName} ${entry.student.lastName}`;
                const busy = savingId === entry.student.id;
                return (
                  <li key={entry.student.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{name}</p>
                      <p className="truncate text-xs text-muted">{entry.student.email}</p>
                    </div>
                    <div
                      role="group"
                      aria-label={`Attendance for ${name}`}
                      className={cn("flex shrink-0 gap-1 rounded-full border border-line bg-surface-2 p-1 transition-opacity", busy && "opacity-60")}
                    >
                      {MARKS.map((mark) => {
                        const active = current === mark.value;
                        return (
                          <button
                            key={mark.value}
                            type="button"
                            title={mark.hint}
                            aria-pressed={active}
                            aria-busy={busy}
                            disabled={busy}
                            onClick={() => void saveMark(entry, mark.value)}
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
          </>
        )}

        {undo && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-accent-soft px-5 py-3 text-sm"
          >
            <span className="text-ink">
              {undo.name} saved as {undo.status.toLowerCase()}.
            </span>
            <span className="flex items-center gap-3">
              <span className="text-xs tabular-nums text-muted">{secondsLeft}s</span>
              <button
                type="button"
                onClick={() => void undoLast()}
                disabled={savingId === undo.studentId}
                className="rounded-card border border-accent px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
              >
                Undo
              </button>
            </span>
          </div>
        )}
        {error && <p role="alert" className="border-t border-line bg-red-50 px-5 py-3 text-sm text-red">{error}</p>}
      </CardBody>
    </Card>
  );
}
