"use client";

// What a finished attempt actually said: the question, the answer the student
// gave, whether it was right and the correct answer plus explanation.
import { useEffect, useState } from "react";
import { CircleCheck, CircleX, CircleHelp, ChevronDown } from "lucide-react";
import { Badge, Card, CardBody, CardHeader, Skeleton, cn } from "@/components/ui";
import { apiGet } from "@/lib/client/api";
import { formatScore } from "@/lib/client/format";

export type ReviewQuestion = {
  id: string;
  prompt: string;
  type: string;
  options: string[];
  points: number;
  givenAnswer: string | null;
  correctAnswer: string | null;
  correct: boolean | null;
  explanation: string | null;
};

export type AttemptReview = {
  attempt: { id: string; attemptNo: number; status: string; score: number | null; maxScore: number | null; passed: boolean | null; submittedAt: string | null };
  quiz: { id: string; title: string; passingScore: number | string | null };
  questions: ReviewQuestion[];
};

/** Loads one attempt's review and renders it. `attemptId` null renders nothing. */
export function AttemptReviewPanel({ attemptId, onClose }: { attemptId: string | null; onClose: () => void }) {
  const [data, setData] = useState<AttemptReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!attemptId) return;
    let live = true;
    setLoading(true);
    setError(null);
    setData(null);
    apiGet<AttemptReview>(`/api/student/attempts/${encodeURIComponent(attemptId)}/review`)
      .then((body) => { if (live) setData(body); })
      .catch((err: unknown) => { if (live) setError(err instanceof Error ? err.message : "The review could not be loaded."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [attemptId, reloadKey]);

  if (!attemptId) return null;

  return (
    <Card>
      <CardHeader
        as="h2"
        title="Review answers"
        description="Your answers against the correct ones. Written answers are graded by your mentor."
        actions={
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-line/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Close
          </button>
        }
      />
      <CardBody>
        {loading && !data ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : error ? (
          <div role="alert" className="flex flex-col items-start gap-2">
            <p className="text-sm text-red">{error}</p>
            <button
              type="button"
              onClick={() => { setError(null); setReloadKey((k) => k + 1); }}
              className="rounded text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Try again
            </button>
          </div>
        ) : data ? (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-card bg-surface-2 px-4 py-3">
              <span className="text-sm font-medium text-ink">Attempt {data.attempt.attemptNo}</span>
              <span className="text-sm text-muted tabular-nums">
                {data.attempt.score == null ? "Not graded yet" : data.attempt.maxScore ? formatScore(data.attempt.score, data.attempt.maxScore) : data.attempt.score}
              </span>
              {data.attempt.passed === true && <Badge variant="green">Passed</Badge>}
              {data.attempt.passed === false && <Badge variant="red">Below pass mark</Badge>}
              {data.attempt.status === "SUBMITTED" && <Badge variant="amber">Awaiting mentor</Badge>}
            </div>
            {data.questions.length === 0 ? (
              <p className="text-sm text-muted">This attempt has no stored questions to review.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {data.questions.map((question, index) => (
                  <ReviewRow key={question.id || index} question={question} index={index} />
                ))}
              </ol>
            )}
          </>
        ) : null}
      </CardBody>
    </Card>
  );
}

function ReviewRow({ question, index }: { question: ReviewQuestion; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const state = question.correct === null ? "pending" : question.correct ? "right" : "wrong";
  const Icon = state === "right" ? CircleCheck : state === "wrong" ? CircleX : CircleHelp;
  const label = state === "right" ? "Correct" : state === "wrong" ? "Incorrect" : "Awaiting grading";
  return (
    <li className={cn("rounded-card border px-4 py-3", state === "wrong" ? "border-red-200 bg-red-50" : "border-line bg-surface")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="flex min-w-0 items-start gap-2">
          <Icon className={cn("mt-0.5 size-4 shrink-0", state === "right" ? "text-success-600" : state === "wrong" ? "text-red" : "text-warning-600")} strokeWidth={1.75} aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-ink">{index + 1}. {question.prompt}</span>
            <span className="mt-0.5 block text-xs text-muted">
              {label} · {question.points} {question.points === 1 ? "point" : "points"}
            </span>
          </span>
        </span>
        <ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-muted transition-transform duration-150", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <dl className="mt-3 grid gap-2 border-t border-line/70 pt-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Your answer</dt>
            <dd className={cn("mt-0.5 break-words", question.givenAnswer ? "text-ink" : "italic text-muted")}>
              {question.givenAnswer ?? "Not answered"}
            </dd>
          </div>
          {question.correctAnswer !== null && (
            <div>
              <dt className="text-xs text-muted">Correct answer</dt>
              <dd className="mt-0.5 break-words text-ink">{question.correctAnswer}</dd>
            </div>
          )}
          {question.explanation && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Why</dt>
              <dd className="mt-0.5 text-ink">{question.explanation}</dd>
            </div>
          )}
        </dl>
      )}
    </li>
  );
}
