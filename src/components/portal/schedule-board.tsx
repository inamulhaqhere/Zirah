"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarArrowDown, CalendarDays, CalendarPlus, Pencil, Play, Square, Video, X } from "lucide-react";
import { Avatar, Button, Card, CardBody, Field, Input, Modal, Select } from "@/components/ui";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { StatusBadge } from "@/components/portal/status-badge";
import { apiSend, errorMessage } from "@/lib/client/api";
import { downloadIcs, sessionsToIcs } from "@/lib/client/calendar";
import { dayKey, formatDay, formatTimeRange, formatWeekday, personName, toDate } from "@/lib/client/format";
import { courseLabel, safeUrl, type BatchRef, type CourseRef, type UserRef } from "@/lib/client/student";
import { sessionDisplayStatus } from "@/lib/client/session-status";

export interface BoardSession {
  id: string;
  title?: string | null;
  type?: string | null;
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
  status?: string | null;
  meetingUrl?: string | null;
  course?: CourseRef | null;
  batch?: BatchRef | null;
  mentor?: UserRef | null;
}

export interface BatchOption {
  id: string;
  name?: string | null;
  code?: string | null;
  course?: { title?: string | null } | null;
}

export interface ScheduleBoardProps {
  sessions: BoardSession[];
  timeZone?: string | null;
  /** Mentors and managers get the create, reschedule and cancel controls. */
  canManage?: boolean;
  /** Batches a mentor may schedule into (`/api/mentor/batches`). */
  batches?: BatchOption[];
}

const TYPE_LABEL: Record<string, string> = {
  LECTURE: "Lecture",
  LAB: "Lab",
  OFFICE_HOUR: "Office hour",
  EXAM: "Exam",
};

const TYPE_OPTIONS = Object.entries(TYPE_LABEL);

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/** `<input type="date">` / `<input type="time">` values from an instant, in the browser's zone. */
function localFields(value: BoardSession["startsAt"]) {
  const date = toDate(value);
  if (!date) return { date: "", time: "" };
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

/** Local date + time inputs to an ISO instant; `null` when either is empty or invalid. */
function toInstant(date: string, time: string): string | null {
  if (!date || !time) return null;
  const parsed = new Date(`${date}T${time}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function ScheduleBoard({ sessions, timeZone, canManage = false, batches = [] }: ScheduleBoardProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<BoardSession | null>(null);
  const [cancelling, setCancelling] = useState<BoardSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function conduct(session: BoardSession, action: "start" | "end") {
    setError(null);
    setBusyId(session.id);
    try {
      await apiSend(`/api/sessions/${session.id}/${action}`, "POST");
      refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  }

  const now = Date.now();
  const { upcoming, past, days } = useMemo(() => groupSessions(sessions, timeZone, now), [sessions, timeZone, now]);

  function refresh() {
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-5">
      <WeekStrip days={days} timeZone={timeZone} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {upcoming.length === 0
            ? "Nothing on the calendar yet."
            : `${upcoming.length} upcoming ${upcoming.length === 1 ? "class" : "classes"} across ${upcoming.length} ${upcoming.length === 1 ? "day" : "days"}`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {upcoming.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<CalendarArrowDown />}
              onClick={() => {
                const file = sessionsToIcs(upcoming.flatMap((group) => group.items), { name: canManage ? "My teaching schedule" : "My class schedule" });
                downloadIcs("zirah-schedule.ics", file);
              }}
            >
              Add to calendar
            </Button>
          )}
          {canManage && batches.length > 0 && (
            <Button size="sm" leftIcon={<CalendarPlus />} onClick={() => { setError(null); setCreating(true); }}>
              Schedule a class
            </Button>
          )}
        </div>
      </div>

      {error && !creating && !editing && (
        <p role="alert" className="rounded-control bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      {upcoming.length === 0 ? (
        <Card>
          <CardBody className="flex flex-col items-center gap-2 py-10 text-center">
            <CalendarDays className="size-6 text-muted" strokeWidth={1.75} aria-hidden />
            <p className="font-semibold text-ink">No classes on the calendar</p>
            <p className="max-w-sm text-sm text-muted">
              {canManage
                ? "Pick a batch and a time above and the session appears here and in your students' schedules."
                : "Sessions appear here as soon as your mentor schedules them."}
            </p>
          </CardBody>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {upcoming.map((group, index) => (
            <section key={group.key} id={`day-${group.key}`} aria-label={`${formatWeekday(group.startsAt, timeZone)} ${formatDay(group.startsAt, timeZone)}`} className="animate-rise scroll-mt-24" style={{ animationDelay: `${Math.min(index, 5) * 40}ms` }}>
              <DayHeading date={group.startsAt} timeZone={timeZone} count={group.items.length} />
              <ol className="mt-3 flex flex-col gap-3">
                {group.items.map((session) => (
                  <li key={session.id}>
                    <SessionCard
                      session={session}
                      timeZone={timeZone}
                      canManage={canManage}
                      busy={busyId === session.id}
                      onStart={() => conduct(session, "start")}
                      onEnd={() => conduct(session, "end")}
                      onReschedule={() => { setError(null); setEditing(session); }}
                      onCancel={() => { setError(null); setCancelling(session); }}
                    />
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {past.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm font-semibold text-muted hover:text-ink">
            Past classes ({past.length})
          </summary>
          <ol className="mt-3 flex flex-col gap-3 opacity-70">
            {past.slice(0, 20).map((session) => (
              <li key={session.id}>
                <SessionCard session={session} timeZone={timeZone} />
              </li>
            ))}
          </ol>
        </details>
      )}

      {canManage && (
        <>
          <SessionForm
            open={creating}
            mode="create"
            batches={batches}
            timeZone={timeZone}
            onClose={() => setCreating(false)}
            onSaved={() => { setCreating(false); refresh(); }}
            onError={setError}
          />
          <SessionForm
            open={!!editing}
            mode="edit"
            session={editing ?? undefined}
            batches={batches}
            timeZone={timeZone}
            onClose={() => setEditing(null)}
            onSaved={() => { setEditing(null); refresh(); }}
            onError={setError}
          />
          <ConfirmDialog
            open={!!cancelling}
            title="Cancel this class?"
            description={cancelling ? `“${cancelling.title || courseLabel(cancelling)}” is removed from every student's schedule and marked cancelled.` : undefined}
            confirmLabel="Cancel class"
            cancelLabel="Keep it"
            variant="danger"
            pending={pending}
            onClose={() => setCancelling(null)}
            onConfirm={async () => {
              if (!cancelling) return;
              try {
                await apiSend(`/api/sessions/${cancelling.id}/cancel`, "POST");
                setCancelling(null);
                refresh();
              } catch (caught) {
                setError(errorMessage(caught));
                setCancelling(null);
              }
            }}
          />
        </>
      )}
    </div>
  );
}

function groupSessions(sessions: BoardSession[], timeZone: string | null | undefined, now: number) {
  const sorted = sessions
    .filter((session) => toDate(session.startsAt))
    .sort((a, b) => (toDate(a.startsAt)?.getTime() ?? 0) - (toDate(b.startsAt)?.getTime() ?? 0));

  const upcoming: { key: string; startsAt: string | Date; items: BoardSession[] }[] = [];
  const past: BoardSession[] = [];

  for (const session of sorted) {
    const ends = toDate(session.endsAt)?.getTime() ?? toDate(session.startsAt)?.getTime() ?? 0;
    if (ends < now) past.push(session);
    else {
      const key = dayKey(session.startsAt, timeZone);
      const last = upcoming[upcoming.length - 1];
      if (last && last.key === key) last.items.push(session);
      else upcoming.push({ key, startsAt: session.startsAt as string, items: [session] });
    }
  }

  // Next seven days, for the strip that shows where the week is busy.
  const byDay = new Map(upcoming.map((group) => [group.key, group.items.length]));
  const days = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const key = dayKey(date, timeZone);
    return { key, date, count: byDay.get(key) ?? 0, today: offset === 0 };
  });

  return { upcoming, past: past.reverse(), days };
}

function WeekStrip({ days, timeZone }: { days: { key: string; date: Date; count: number; today: boolean }[]; timeZone?: string | null }) {
  const total = days.reduce((sum, day) => sum + day.count, 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="desk-section-label">Next seven days</p>
        <p className="text-xs font-medium text-muted">
          {total === 0 ? "No classes booked" : `${total} ${total === 1 ? "class" : "classes"} booked`}
        </p>
      </div>
      <ol className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((day) => {
          const label = new Intl.DateTimeFormat("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: timeZone ?? undefined,
          }).format(day.date);
          const body = (
            <>
              <span className={"text-[11px] font-semibold uppercase tracking-wide " + (day.today ? "text-accent" : "text-muted")}>
                {new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: timeZone ?? undefined }).format(day.date)}
              </span>
              <span className={"desk-figure text-sm font-bold " + (day.today ? "text-accent" : "text-ink")}>
                {new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: timeZone ?? undefined }).format(day.date)}
              </span>
              {/* The count, not a dot: a busy day reads at a glance. */}
              <span
                className={
                  "desk-figure inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-semibold " +
                  (day.count === 0 ? "text-muted/70" : "bg-accent text-white")
                }
              >
                <span aria-hidden>{day.count}</span>
              </span>
            </>
          );
          const classes =
            "flex min-h-11 flex-col items-center gap-1 rounded-control border px-1 py-2 text-center transition-colors " +
            (day.today ? "border-accent bg-accent-soft" : "border-line bg-white hover:border-ink-300");
          return (
            <li key={day.key}>
              {day.count > 0 ? (
                <a href={`#day-${day.key}`} aria-label={`${label}, ${day.count} ${day.count === 1 ? "class" : "classes"}`} className={classes}>
                  {body}
                </a>
              ) : (
                <div aria-label={`${label}, no classes`} className={classes + " opacity-70"}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function DayHeading({ date, timeZone, count }: { date: string | Date; timeZone?: string | null; count: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
      <h2 className="font-display text-lg font-bold text-ink">
        {formatWeekday(date, timeZone)} <span className="font-sans text-sm font-medium text-muted">· {formatDay(date, timeZone)}</span>
      </h2>
      <span className="text-xs font-semibold text-muted">{count === 1 ? "1 class" : `${count} classes`}</span>
    </div>
  );
}

function SessionCard({
  session,
  timeZone,
  canManage = false,
  busy = false,
  onReschedule,
  onCancel,
  onStart,
  onEnd,
}: {
  session: BoardSession;
  timeZone?: string | null;
  canManage?: boolean;
  busy?: boolean;
  onReschedule?: () => void;
  onCancel?: () => void;
  onStart?: () => void;
  onEnd?: () => void;
}) {
  const displayStatus = sessionDisplayStatus(session);
  const live = displayStatus === "LIVE";
  const join = safeUrl(session.meetingUrl);
  const canJoin = !!join && (session.status === "LIVE" || session.status === "SCHEDULED");
  const type = session.type ? TYPE_LABEL[session.type] ?? session.type : null;
  const meta = [courseLabel(session), session.batch?.code || session.batch?.name, type].filter(Boolean).join(" · ");

  return (
    <Card className={live ? "border-red/40 bg-red-50/40" : undefined}>
      <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex shrink-0 flex-col gap-0.5 sm:w-36">
          <span className="text-sm font-bold text-ink">{formatTimeRange(session.startsAt, session.endsAt, timeZone)}</span>
          {live && <span className="text-xs font-semibold text-red">Live now</span>}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 font-semibold text-ink">{session.title || courseLabel(session)}</p>
            {session.status && <StatusBadge status={displayStatus} size="sm" />}
          </div>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted sm:truncate">{meta}</p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 [&>*]:justify-center sm:flex sm:w-auto sm:shrink-0 sm:flex-wrap sm:items-center">
          {session.mentor && (
            <span className="hidden items-center gap-1.5 text-sm text-muted sm:flex">
              <Avatar name={personName(session.mentor)} size="sm" />
              <span className="hidden lg:inline">{personName(session.mentor)}</span>
            </span>
          )}
          {canJoin && join && (
            <a
              href={join}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-control bg-accent px-3 py-1.5 text-sm font-semibold text-accent-fg hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Video className="size-4" strokeWidth={1.75} aria-hidden />
              Join
            </a>
          )}
          {canManage && onStart && session.status === "SCHEDULED" && (
            <Button size="sm" variant="secondary" leftIcon={<Play />} onClick={onStart} loading={busy} disabled={busy}>
              Start
            </Button>
          )}
          {canManage && onEnd && session.status === "LIVE" && (
            <Button size="sm" variant="secondary" leftIcon={<Square />} onClick={onEnd} loading={busy} disabled={busy}>
              End
            </Button>
          )}
          {canManage && onReschedule && session.status !== "ENDED" && session.status !== "CANCELLED" && (
            <Button size="sm" variant="ghost" leftIcon={<Pencil />} onClick={onReschedule}>
              Reschedule
            </Button>
          )}
          {canManage && onCancel && session.status !== "ENDED" && session.status !== "CANCELLED" && (
            <Button size="sm" variant="ghost" leftIcon={<X />} onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

function SessionForm({
  open,
  mode,
  session,
  batches,
  timeZone,
  onClose,
  onSaved,
  onError,
}: {
  open: boolean;
  mode: "create" | "edit";
  session?: BoardSession;
  batches: BatchOption[];
  timeZone?: string | null;
  onClose: () => void;
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const start = localFields(session?.startsAt);
  const end = localFields(session?.endsAt);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const data = new FormData(event.currentTarget);
    const startsAt = toInstant(String(data.get("date") ?? ""), String(data.get("start") ?? ""));
    const endsAt = toInstant(String(data.get("date") ?? ""), String(data.get("end") ?? ""));
    if (!startsAt || !endsAt) {
      setFormError("Pick a date and both times.");
      return;
    }
    if (new Date(endsAt) <= new Date(startsAt)) {
      setFormError("The end time has to be after the start time.");
      return;
    }
    const body: Record<string, unknown> = {
      title: String(data.get("title") ?? "").trim(),
      type: String(data.get("type") ?? "LECTURE"),
      startsAt,
      endsAt,
      meetingUrl: String(data.get("meetingUrl") ?? "").trim() || undefined,
    };
    try {
      if (mode === "create") {
        await apiSend("/api/sessions", "POST", { ...body, batchId: String(data.get("batchId") ?? "") });
      } else if (session) {
        await apiSend(`/api/sessions/${session.id}`, "PATCH", body);
      }
      onSaved();
    } catch (caught) {
      const message = errorMessage(caught);
      setFormError(message);
      onError(message);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={mode === "create" ? "Schedule a class" : "Reschedule class"} size="md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        {mode === "create" ? (
          <Field label="Batch" required htmlFor="session-batch">
            {(field) => (
              <Select id={field.id} name="batchId" required defaultValue="">
                <option value="" disabled>
                  Choose a batch
                </option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.code || batch.name}
                    {batch.course?.title ? ` — ${batch.course.title}` : ""}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <p className="text-sm text-muted">
            {session?.title || courseLabel(session ?? {})} · times are saved for everyone in their own zone.
          </p>
        )}

        <Field label="Title" required htmlFor="session-title">
          {(field) => (
            <Input id={field.id} name="title" required minLength={3} maxLength={200} defaultValue={session?.title ?? ""} placeholder="Week 3 — React state" />
          )}
        </Field>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Date" required htmlFor="session-date">
            {(field) => <Input id={field.id} name="date" type="date" required defaultValue={start.date} />}
          </Field>
          <Field label="Starts" required htmlFor="session-start">
            {(field) => <Input id={field.id} name="start" type="time" required defaultValue={start.time} />}
          </Field>
          <Field label="Ends" required htmlFor="session-end">
            {(field) => <Input id={field.id} name="end" type="time" required defaultValue={end.time} />}
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type" htmlFor="session-type">
            {(field) => (
              <Select id={field.id} name="type" defaultValue={session?.type ?? "LECTURE"}>
                {TYPE_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Meeting link" htmlFor="session-link" hint="Zoom, Meet or Teams URL. Optional.">
            {(field) => <Input id={field.id} name="meetingUrl" type="url" defaultValue={session?.meetingUrl ?? ""} placeholder="https://meet.google.com/..." />}
          </Field>
        </div>

        {formError && (
          <p role="alert" className="rounded-control bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {mode === "create" ? "Schedule class" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
