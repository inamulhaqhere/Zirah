"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CalendarPlus, Pencil, Play, Square, TriangleAlert, Video } from "lucide-react";
import { Button, Field, Input, Modal, Select } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";

type SessionRow = {
  id: string;
  title: string;
  type: string;
  status: "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED";
  startsAt: string;
  endsAt: string;
  meetingUrl: string | null;
};

type Option = { id: string; label: string };
type BatchOption = Option & { mentors: Option[] };

/** Local `datetime-local` string for a Date, in the admin's time zone. */
function toLocalInput(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

function ModalError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-control border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

function defaultSlot(): { start: string; end: string } {
  const start = new Date(Date.now() + 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  return { start: toLocalInput(start), end: toLocalInput(new Date(start.getTime() + 90 * 60 * 1000)) };
}

export function ClassRowActions({ session }: { session: SessionRow }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [slot, setSlot] = useState(defaultSlot);
  const [title, setTitle] = useState(session.title);
  const [meetingUrl, setMeetingUrl] = useState(session.meetingUrl ?? "");

  async function run(action: "start" | "end" | "cancel") {
    setError(null);
    setBusy(action);
    try {
      await apiSend(`/api/sessions/${session.id}/${action}`, "POST");
      setRevoking(false);
      startTransition(() => router.refresh());
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function saveTimes() {
    setError(null);
    setBusy("reschedule");
    try {
      await apiSend(`/api/sessions/${session.id}`, "PATCH", {
        title: title.trim() || session.title,
        startsAt: new Date(slot.start).toISOString(),
        endsAt: new Date(slot.end).toISOString(),
        meetingUrl: meetingUrl.trim() ? meetingUrl.trim() : null,
      });
      setEditing(false);
      startTransition(() => router.refresh());
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  const ended = session.status === "ENDED" || session.status === "CANCELLED";

  return (
    <div className="flex flex-row flex-nowrap items-center justify-end gap-1 whitespace-nowrap">
      {session.status === "SCHEDULED" ? (
        <Button size="sm" variant="secondary" leftIcon={<Play />} onClick={() => run("start")} loading={busy === "start"} disabled={pending || busy !== null} className="whitespace-nowrap">
          <span className="hidden sm:inline">Start</span>
        </Button>
      ) : null}
      {session.status === "LIVE" ? (
        <Button size="sm" variant="secondary" leftIcon={<Square />} onClick={() => run("end")} loading={busy === "end"} disabled={pending || busy !== null}>
          End
        </Button>
      ) : null}
      {session.meetingUrl && !ended ? (
        <a
          href={session.meetingUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Join the meeting"
          className="inline-flex size-9 items-center justify-center rounded-control text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Video className="size-4" aria-hidden />
          <span className="sr-only">Join the meeting</span>
        </a>
      ) : null}
      {!ended ? (
        <>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Pencil />}
            onClick={() => {
              setError(null);
              setEditing(true);
            }}
            disabled={busy !== null}
            title="Move this class"
            className="size-9 px-0"
          >
            <span className="sr-only">Move</span>
          </Button>
          <Button size="sm" variant="ghost" leftIcon={<Ban />} onClick={() => setRevoking(true)} disabled={busy !== null} title="Revoke this class" className="size-9 px-0">
            <span className="sr-only">Revoke</span>
          </Button>
        </>
      ) : null}

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Move this class"
        description="Enrolled students see the new time on their schedule straight away."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(false)} disabled={busy !== null}>
              Cancel
            </Button>
            <Button onClick={saveTimes} loading={busy === "reschedule"} disabled={!slot.start || !slot.end || busy !== null}>
              Save new time
            </Button>
          </>
        }
      >
        <ModalError message={error} />
        <div className="flex flex-col gap-4">
          <Field label="Class title" htmlFor="move-title">
            <Input id="move-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts" htmlFor="move-start">
              <Input id="move-start" type="datetime-local" value={slot.start} onChange={(event) => setSlot((prev) => ({ ...prev, start: event.target.value }))} />
            </Field>
            <Field label="Ends" htmlFor="move-end" hint="Must be after the start.">
              <Input id="move-end" type="datetime-local" value={slot.end} onChange={(event) => setSlot((prev) => ({ ...prev, end: event.target.value }))} />
            </Field>
          </div>
          <Field label="Meeting link" htmlFor="move-link" hint="Leave empty to use the batch's default room.">
            <Input id="move-link" type="url" value={meetingUrl} onChange={(event) => setMeetingUrl(event.target.value)} placeholder="https://meet.google.com/…" />
          </Field>
        </div>
      </Modal>

      <Modal
        open={revoking}
        onClose={() => setRevoking(false)}
        title="Revoke this class?"
        description={`${session.title} is called off. The record stays in the audit trail and enrolled students see it as revoked.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRevoking(false)} disabled={busy !== null}>
              Keep it
            </Button>
            <Button variant="danger" onClick={() => run("cancel")} loading={busy === "cancel"}>
              Revoke class
            </Button>
          </>
        }
      >
        <ModalError message={error} />
        <p className="flex items-start gap-2 text-sm text-muted">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
          A live class ends immediately. If you meant to move it instead, use Move.
        </p>
      </Modal>
    </div>
  );
}

export function NewClassPanel({
  batches,
  mentors,
}: {
  batches: BatchOption[];
  mentors: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchId, setBatchId] = useState(batches[0]?.id ?? "");
  const [mentorId, setMentorId] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState("LECTURE");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [slot, setSlot] = useState(defaultSlot);

  const batch = batches.find((item) => item.id === batchId);
  const roster = batch?.mentors ?? [];
  const options = roster.length > 0 ? roster : mentors;
  const selectedMentor = roster.some((m) => m.id === mentorId) ? mentorId : (roster[0]?.id ?? "");

  async function create() {
    setError(null);
    setBusy(true);
    try {
      await apiSend("/api/sessions", "POST", {
        batchId,
        mentorId: selectedMentor || undefined,
        title: title.trim() || "Class session",
        type,
        startsAt: new Date(slot.start).toISOString(),
        endsAt: new Date(slot.end).toISOString(),
        meetingUrl: meetingUrl.trim() || undefined,
      });
      setOpen(false);
      setTitle("");
      setMeetingUrl("");
      setSlot(defaultSlot());
      startTransition(() => router.refresh());
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-card border border-ink-200 bg-surface">
      <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg text-text">Schedule a class</h2>
          <p className="text-sm text-muted">Pick a batch, a mentor and a slot. Students see it in their calendar immediately.</p>
        </div>
        <Button variant="accent" leftIcon={<CalendarPlus />} onClick={() => setOpen(true)} disabled={batches.length === 0}>
          New class
        </Button>
      </div>
      {batches.length === 0 ? (
        <p className="border-t border-ink-200 px-5 py-3 text-sm text-muted">All batches are completed — create a batch first.</p>
      ) : null}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New class session"
        description="The mentor must already be assigned to the batch."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="accent" onClick={create} loading={busy} disabled={!batchId || !slot.start || !slot.end}>
              Schedule class
            </Button>
          </>
        }
      >
        <ModalError message={error} />
        <div className="flex flex-col gap-4">
          <Field label="Batch" htmlFor="new-batch" required>
            <Select id="new-batch" value={batchId} onChange={(event) => setBatchId(event.target.value)}>
              {batches.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mentor" htmlFor="new-mentor" required hint={roster.length === 0 ? "No mentor assigned to this batch yet." : undefined}>
              <Select id="new-mentor" value={selectedMentor} onChange={(event) => setMentorId(event.target.value)}>
                {options.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Type" htmlFor="new-type">
              <Select id="new-type" value={type} onChange={(event) => setType(event.target.value)}>
                <option value="LECTURE">Lecture</option>
                <option value="LAB">Lab</option>
                <option value="OFFICE_HOUR">Office hours</option>
                <option value="EXAM">Exam</option>
              </Select>
            </Field>
          </div>
          <Field label="Title" htmlFor="new-title" hint="Shown on the student's calendar.">
            <Input id="new-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Week 6 — Threat modelling" maxLength={120} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts" htmlFor="new-start" required>
              <Input id="new-start" type="datetime-local" value={slot.start} onChange={(event) => setSlot((prev) => ({ ...prev, start: event.target.value }))} />
            </Field>
            <Field label="Ends" htmlFor="new-end" required>
              <Input id="new-end" type="datetime-local" value={slot.end} onChange={(event) => setSlot((prev) => ({ ...prev, end: event.target.value }))} />
            </Field>
          </div>
          <Field label="Meeting link" htmlFor="new-link" hint="Optional. Without one students join from the portal room.">
            <Input id="new-link" type="url" value={meetingUrl} onChange={(event) => setMeetingUrl(event.target.value)} placeholder="https://meet.google.com/…" />
          </Field>
          {pending ? <p className="text-sm text-muted">Refreshing the list…</p> : null}
        </div>
      </Modal>
    </div>
  );
}
