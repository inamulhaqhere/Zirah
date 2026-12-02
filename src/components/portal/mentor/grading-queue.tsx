"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Keyboard } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiSend, errorMessage } from "@/lib/client/api";
import { cn } from "@/components/ui/cn";

export interface GradingItem {
  id: string;
  submittedAt: string;
  score: string | null;
  assignment: { title: string; maxScore: number; course: { code: string; title: string } };
  student: { firstName: string; lastName: string };
}

/**
 * Keyboard-first grading: j/k to move, 1–5 to score, Enter to save and advance.
 * The same marks are available as buttons for touch and mouse.
 */
export function GradingQueue({ submissions }: { submissions: GradingItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);

  const queue = useMemo(() => submissions.filter((item) => !item.score), [submissions]);
  const current = queue[index] ?? null;

  useEffect(() => {
    setFeedback("");
  }, [current?.id]);

  const setScore = (band: number) => {
    if (!current) return;
    const score = Math.round((current.assignment.maxScore * band) / 5);
    setScores((value) => ({ ...value, [current.id]: score }));
  };

  const save = async () => {
    if (!current || saving) return;
    const score = scores[current.id];
    if (score === undefined) {
      toast.push({ tone: "info", title: "Pick a score first", description: "Press 1–5, then Enter." });
      return;
    }
    setSaving(true);
    try {
      await apiSend(`/api/mentor/submissions/${current.id}/grade`, "POST", { score, feedback: feedback.trim() || undefined });
      toast.push({ tone: "success", title: `Graded ${current.student.firstName}`, description: `${score}/${current.assignment.maxScore} · saved.` });
      setIndex((value) => Math.min(value, Math.max(0, queue.length - 2)));
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Grade not saved", description: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (!current) return;
      if (event.key === "j" || event.key === "ArrowDown") {
        event.preventDefault();
        setIndex((value) => Math.min(queue.length - 1, value + 1));
      } else if (event.key === "k" || event.key === "ArrowUp") {
        event.preventDefault();
        setIndex((value) => Math.max(0, value - 1));
      } else if (["1", "2", "3", "4", "5"].includes(event.key)) {
        event.preventDefault();
        setScore(Number(event.key));
      } else if (event.key === "Enter") {
        event.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (queue.length === 0) return null;
  const band = current ? Math.round(((scores[current.id] ?? 0) / current.assignment.maxScore) * 5) : 0;

  return (
    <Card className="mb-6">
      <CardHeader
        title="Grading queue"
        description={`${index + 1} of ${queue.length} waiting · j / k to move, 1–5 to score, Enter to save.`}
        actions={<Keyboard className="size-4 text-muted" aria-hidden />}
      />
      <CardBody className="flex flex-col gap-4">
        {current ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-ink">
                  {current.student.firstName} {current.student.lastName}
                </p>
                <p className="truncate text-sm text-muted">{current.assignment.course.code} · {current.assignment.title}</p>
              </div>
              <Badge variant="blue">out of {current.assignment.maxScore}</Badge>
            </div>

            <div role="group" aria-label="Score band" className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((value) => {
                const score = Math.round((current.assignment.maxScore * value) / 5);
                const active = band === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setScore(value)}
                    aria-pressed={active}
                    className={cn(
                      "flex h-11 min-w-16 flex-col items-center justify-center rounded-control border px-3 text-sm transition-colors",
                      active ? "border-accent bg-accent-soft font-semibold text-ink" : "border-line text-ink-700 hover:border-ink-300"
                    )}
                  >
                    <span>{value}</span>
                    <span className="text-[10px] text-muted">{score}</span>
                  </button>
                );
              })}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">Feedback (optional)</span>
              <textarea
                ref={feedbackRef}
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                rows={3}
                placeholder="One thing that worked, one thing to change…"
                className="w-full rounded-control border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" onClick={save} loading={saving} disabled={saving || band === 0}>
                Save and next
              </Button>
              <Button type="button" variant="secondary" onClick={() => setIndex((value) => Math.max(0, value - 1))} disabled={index === 0}>
                <ArrowLeft className="size-4" aria-hidden /> Previous
              </Button>
              <Button type="button" variant="ghost" onClick={() => setIndex((value) => Math.min(queue.length - 1, value + 1))} disabled={index >= queue.length - 1}>
                Skip <ArrowRight className="size-4" aria-hidden />
              </Button>
              <p className="text-xs text-muted" role="status">
                {band === 0 ? "No score chosen yet." : `Scoring ${scores[current.id]}/${current.assignment.maxScore}.`}
              </p>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">Queue finished. The table below keeps the full record.</p>
        )}
      </CardBody>
    </Card>
  );
}
