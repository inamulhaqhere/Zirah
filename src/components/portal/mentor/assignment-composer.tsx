"use client";

// Mentor-authored assignments: create for a course you teach, see the list,
// remove one that has no submissions yet.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, ClipboardList, Loader2, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Field, Input, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiSend, errorMessage } from "@/lib/client/api";
import { formatDate, formatScore } from "@/lib/client/format";

export type MentorCourse = { id: string; title: string; code: string };
export type MentorAssignment = {
  id: string;
  title: string;
  description: string;
  type: string;
  maxScore: string | number;
  dueAt: string;
  allowLate: boolean;
  latePenaltyPct: number;
  course: { id: string; title: string; code: string };
  _count?: { submissions: number };
};

const TYPES = [
  { value: "FILE", label: "File upload" },
  { value: "TEXT", label: "Written answer" },
  { value: "URL", label: "Link submission" },
];

export function AssignmentComposer({ courses, initial }: { courses: MentorCourse[]; initial: MentorAssignment[] }) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState(initial.length === 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    courseId: courses[0]?.id ?? "",
    title: "",
    description: "",
    type: "FILE",
    maxScore: "100",
    dueAt: "",
    allowLate: true,
    latePenaltyPct: "10",
  });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.courseId) return setError("Pick the course this assignment belongs to.");
    if (form.title.trim().length < 3) return setError("Give the assignment a title.");
    if (form.description.trim().length < 3) return setError("Add the brief students will read.");
    if (!form.dueAt) return setError("Set a due date and time.");
    setSaving(true);
    try {
      const created = await apiSend<MentorAssignment>("/api/mentor/assignments", "POST", {
        courseId: form.courseId,
        title: form.title,
        description: form.description,
        type: form.type,
        maxScore: Number(form.maxScore) || 100,
        dueAt: new Date(form.dueAt).toISOString(),
        allowLate: form.allowLate,
        latePenaltyPct: Number(form.latePenaltyPct) || 0,
      });
      setRows((prev) => [created, ...prev]);
      setOpen(false);
      setForm((f) => ({ ...f, title: "", description: "", dueAt: "" }));
      toast.push({ tone: "success", title: "Assignment published", description: "Enrolled students got a notification." });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: MentorAssignment) {
    try {
      await apiSend(`/api/mentor/assignments/${row.id}`, "DELETE");
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast.push({ tone: "success", title: "Assignment removed" });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not remove", description: errorMessage(err) });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Your assignments"
          description="Everything you set for the courses you teach. Students see it the moment it is published."
          actions={
            <Button size="sm" onClick={() => setOpen((v) => !v)} leftIcon={open ? undefined : <Plus className="size-4" />}>
              {open ? "Close" : "New assignment"}
            </Button>
          }
        />
        {open ? (
          <CardBody className="border-b border-line bg-mist/40">
            {courses.length === 0 ? (
              <p className="text-sm text-muted">You are not assigned to a course yet. Ask the academic office to add you to a batch.</p>
            ) : (
              <form onSubmit={submit} className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Course" htmlFor="as-course" required>
                    <Select id="as-course" value={form.courseId} onChange={(e) => set("courseId", e.target.value)}>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.title}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Type" htmlFor="as-type">
                    <Select id="as-type" value={form.type} onChange={(e) => set("type", e.target.value)}>
                      {TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="Title" htmlFor="as-title" required>
                  <Input id="as-title" value={form.title} maxLength={160} onChange={(e) => set("title", e.target.value)} placeholder="Lab 04 — Precision landing profile" />
                </Field>
                <Field label="Brief" htmlFor="as-desc" required hint="What to submit, how it is marked, and any files students need.">
                  <Textarea id="as-desc" rows={4} value={form.description} maxLength={8000} onChange={(e) => set("description", e.target.value)} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Due" htmlFor="as-due" required>
                    <Input id="as-due" type="datetime-local" value={form.dueAt} onChange={(e) => set("dueAt", e.target.value)} />
                  </Field>
                  <Field label="Out of" htmlFor="as-max">
                    <Input id="as-max" type="number" min={1} max={1000} value={form.maxScore} onChange={(e) => set("maxScore", e.target.value)} />
                  </Field>
                  <Field label="Late penalty %" htmlFor="as-penalty">
                    <Input id="as-penalty" type="number" min={0} max={100} value={form.latePenaltyPct} onChange={(e) => set("latePenaltyPct", e.target.value)} />
                  </Field>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--color-accent)]" checked={form.allowLate} onChange={(e) => set("allowLate", e.target.checked)} />
                  Accept late submissions
                </label>
                {error ? <p className="text-sm font-medium text-red-700">{error}</p> : null}
                <div className="flex items-center gap-3">
                  <Button type="submit" disabled={saving} leftIcon={saving ? <Loader2 className="size-4 animate-spin" /> : <CalendarPlus className="size-4" />}>
                    {saving ? "Publishing…" : "Publish assignment"}
                  </Button>
                  <p className="text-xs text-muted">Students in every active batch of this course are notified.</p>
                </div>
              </form>
            )}
          </CardBody>
        ) : null}

        <CardBody className="p-0">
          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ClipboardList}
                title="No assignments yet"
                description="Publish your first one — students see it in the portal and get a notification."
                action={
                  courses.length > 0 ? (
                    <Button size="sm" onClick={() => setOpen(true)} leftIcon={<Plus className="size-4" />}>
                      New assignment
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((row) => {
                const due = new Date(row.dueAt);
                const overdue = due.getTime() < Date.now();
                return (
                  <li key={row.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{row.title}</p>
                        <Badge variant="neutral">{row.course.code}</Badge>
                        <Badge variant={overdue ? "amber" : "green"}>{overdue ? "closed" : "open"}</Badge>
                        <Badge variant="blue">{String(row.type).toLowerCase()}</Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-muted">{row.description}</p>
                      <p className="mt-1 text-xs text-muted">
                        Due {formatDate(row.dueAt)} · out of {formatScore(String(row.maxScore), Number(row.maxScore))}
                        {row.allowLate ? ` · late −${row.latePenaltyPct}%` : " · no late work"} · {row._count?.submissions ?? 0} submitted
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(row)}
                      disabled={(row._count?.submissions ?? 0) > 0}
                      title={(row._count?.submissions ?? 0) > 0 ? "Has submissions — cannot delete" : "Delete"}
                      className="shrink-0 self-start rounded-lg p-2 text-muted transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`Delete ${row.title}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
