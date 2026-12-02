"use client";

// Mentee notes written in the room. Each note is stored against the class session
// it came from, so the record reads back in context instead of floating free.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardBody, CardHeader, cn } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";
import { formatDate, formatTime } from "@/lib/client/format";

export type SessionNote = {
  id: string;
  category: "FEEDBACK" | "PRAISE" | "CONCERN" | "IMPROVEMENT";
  message: string;
  createdAt: string;
  student: { id: string; firstName: string; lastName: string };
  author: { id: string; firstName: string; lastName: string };
};

type RosterStudent = { id: string; firstName: string; lastName: string };

const CATEGORIES: { value: SessionNote["category"]; label: string }[] = [
  { value: "FEEDBACK", label: "Note" },
  { value: "PRAISE", label: "Praise" },
  { value: "CONCERN", label: "Concern" },
  { value: "IMPROVEMENT", label: "To improve" },
];

export function SessionNotes(props: {
  sessionId: string;
  students: RosterStudent[];
  initialNotes: SessionNote[];
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<SessionNote[]>(props.initialNotes);
  const [studentId, setStudentId] = useState(props.students[0]?.id ?? "");
  const [category, setCategory] = useState<SessionNote["category"]>("FEEDBACK");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFor, setSavedFor] = useState<string | null>(null);

  async function save() {
    if (!studentId || message.trim().length < 3) return;
    const student = props.students.find((s) => s.id === studentId);
    setPending(true);
    setError(null);
    setSavedFor(null);
    try {
      await apiSend("/api/mentor/feedback", "POST", {
        studentId,
        sessionId: props.sessionId,
        category,
        message: message.trim(),
      });
      setNotes((prev) => [
        {
          id: `local-${Date.now()}`,
          category,
          message: message.trim(),
          createdAt: new Date().toISOString(),
          student: student ?? { id: studentId, firstName: "Student", lastName: "" },
          author: { id: "me", firstName: "You", lastName: "" },
        },
        ...prev,
      ]);
      setSavedFor(student ? `${student.firstName} ${student.lastName}` : "the student");
      setMessage("");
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
        title="Notes from this session"
        description="Anything you write here stays attached to this class and appears in the student's record."
        actions={<span className="text-xs tabular-nums text-muted">{notes.length} {notes.length === 1 ? "note" : "notes"}</span>}
      />
      <CardBody className="space-y-4">
        {props.students.length === 0 ? (
          <p className="text-sm text-muted">No students on this roster, so there is nobody to write a note about yet.</p>
        ) : (
          <div className="space-y-3 rounded-card border border-line bg-surface-2 p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted">
                Student
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full rounded-card border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {props.students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.firstName} {student.lastName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs text-muted sm:w-44">
                Kind of note
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SessionNote["category"])}
                  className="w-full rounded-card border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {CATEGORIES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Note
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                placeholder="What should the next mentor know before they walk in?"
                className="w-full resize-y rounded-card border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span role="status" className="text-xs text-accent">
                {savedFor ? `Saved for ${savedFor}.` : ""}
              </span>
              <button
                type="button"
                onClick={() => void save()}
                disabled={pending || message.trim().length < 3 || !studentId}
                className={cn(
                  "rounded-card bg-accent px-4 py-2 text-sm font-medium text-accent-fg transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1",
                  (pending || message.trim().length < 3 || !studentId) && "opacity-50",
                )}
              >
                {pending ? "Saving…" : "Save note"}
              </button>
            </div>
            {error && <p role="alert" className="text-sm text-red">{error}</p>}
          </div>
        )}

        {notes.length === 0 ? (
          <p className="text-sm text-muted">No notes from this session yet.</p>
        ) : (
          <ul className="space-y-3">
            {notes.map((note) => (
              <li key={note.id} className="rounded-card border border-line bg-surface px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-ink">
                    {note.student.firstName} {note.student.lastName}
                  </p>
                  <p className="text-xs tabular-nums text-muted">
                    {formatDate(note.createdAt)} · {formatTime(note.createdAt)}
                  </p>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-ink">{note.message}</p>
                <p className="mt-2 text-xs text-muted">
                  {note.category === "FEEDBACK" ? "Note" : CATEGORIES.find((c) => c.value === note.category)?.label} ·{" "}
                  {note.author.firstName} {note.author.lastName}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
