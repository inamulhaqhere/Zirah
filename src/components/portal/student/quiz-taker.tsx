"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleExclamationPoint, Hourglass } from "lucide-react";
import { Button, Card, CardBody, CardHeader, Field, FormMessage, Textarea } from "@/components/ui";
import { FormError } from "@/components/auth/form-helpers";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { StatusBadge } from "@/components/portal/status-badge";
import { AttemptReviewPanel } from "@/components/portal/student/attempt-review";
import { apiSend } from "@/lib/client/api";
import { formatDateTime, formatNumber, formatScore, toDate } from "@/lib/client/format";
import type { AttemptView, QuizQuestion } from "@/lib/client/student";
import { useSubmit } from "@/lib/client/use-submit";

export interface QuizTakerProps {
  quizId: string;
  description?: string;
  /** Questions without answer keys. */
  questions: QuizQuestion[];
  passingScore?: number | string | null;
  timeLimitMinutes?: number | string | null;
  maxAttempts?: number | string | null;
  /** Earlier attempts of the student. */
  attempts: AttemptView[];
  /** An attempt the student started but did not submit. */
  inProgressId: string | null;
}

type Phase = "intro" | "taking" | "result";
type Answers = Record<string, string>;

const EMPTY_ANSWERS: Answers = {};

/** Start an attempt, answer the questions, submit and see the result. */
export function QuizTaker({ quizId, description, questions, passingScore, timeLimitMinutes, maxAttempts, attempts, inProgressId }: QuizTakerProps) {
  const router = useRouter();
  const limit = Number(timeLimitMinutes) > 0 ? Number(timeLimitMinutes) * 60 : null;
  const finished = attempts.filter((attempt) => attempt.status !== "IN_PROGRESS");
  const inProgress = attempts.find((attempt) => attempt.id === inProgressId) ?? null;

  const [phase, setPhase] = useState<Phase>(inProgressId ? "taking" : "intro");
  const [attemptId, setAttemptId] = useState<string | null>(inProgressId);
  // A resumed attempt keeps its original deadline; when the start time is unknown the timer is not shown.
  const [deadline, setDeadline] = useState<number | null>(() => (limit && inProgress?.startedAt ? (toDate(inProgress.startedAt)?.getTime() ?? 0) + limit * 1000 : null));
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS);
  const [result, setResult] = useState<AttemptView | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const max = Number(maxAttempts);
  const used = finished.length + (inProgressId && !attempts.some((attempt) => attempt.id === inProgressId && attempt.status === "IN_PROGRESS") ? 1 : 0);
  const canStart = !(max > 0 && used >= max);
  const unanswered = questions.filter((question) => !answers[question.id]?.trim()).length;

  const { submit: start, pending: starting, error: startError } = useSubmit<{ attempt?: { id: string; startedAt?: string } }>(
    () => apiSend(`/api/student/quizzes/${encodeURIComponent(quizId)}/attempts`),
    {
      onSuccess: (data) => {
        if (!data?.attempt?.id) return;
        setAttemptId(data.attempt.id);
        const startedAt = toDate(data.attempt.startedAt)?.getTime() ?? Date.now();
        setDeadline(limit ? startedAt + limit * 1000 : null);
        setAnswers(EMPTY_ANSWERS);
        setPhase("taking");
      },
    }
  );

  const { submit: send, pending: submitting, error: submitError } = useSubmit<unknown>(
    () => (attemptId ? apiSend(`/api/student/attempts/${encodeURIComponent(attemptId)}/submit`, "POST", { answers }) : Promise.resolve(null)),
    {
      onSuccess: (body) => {
        setResult(readAttempt(body));
        setPhase("result");
        setConfirmOpen(false);
        // Refresh the server data so the attempt counts and links are up to date.
        router.refresh();
      },
    }
  );

  // A timed attempt ends when the time is up (`send` always reads the latest answers).
  useEffect(() => {
    if (phase !== "taking" || deadline === null) return;
    const tick = () => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) void send();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [phase, deadline, send]);

  const answer = (questionId: string, value: string) => setAnswers((current) => ({ ...current, [questionId]: value }));
  // The result is merged into the history until the refreshed server data contains it.
  const history = result && !attempts.some((attempt) => attempt.id === result.id) ? [...attempts, result] : attempts;

  // ---- Result
  if (phase === "result") {
    const scored = result && result.score != null;
    return (
      <div className="flex flex-col gap-6">
        <Card>
          <CardBody className="flex flex-col items-start gap-3">
            {!result || (result.status === "SUBMITTED" && !scored) ? (
              <>
                <CircleExclamationPoint className="size-8 text-warning-600" strokeWidth={1.75} aria-hidden />
                <div>
                  <p className="font-display text-2xl font-bold text-ink">Answers submitted</p>
                  <p className="mt-1 text-sm text-muted">
                    {result ? "Written answers are graded by your mentor. The result appears here once they do." : "Your answers are in. The result appears in your quiz history once it is graded."}
                  </p>
                </div>
              </>
            ) : result?.passed ? (
              <>
                <CircleCheck className="size-8 animate-scale-in text-success-600" strokeWidth={1.75} aria-hidden />
                <div>
                  <p className="animate-rise font-display text-2xl font-bold text-ink">You passed</p>
                  <p className="mt-1 text-sm text-muted">
                    Score {result && (result.maxScore ? formatScore(result.score, result.maxScore) : formatNumber(result.score))}
                    {passingScore != null && ` · pass mark ${formatNumber(passingScore)}`}
                  </p>
                </div>
              </>
            ) : (
              <>
                <CircleExclamationPoint className="size-8 text-red" strokeWidth={1.75} aria-hidden />
                <div>
                  <p className="font-display text-2xl font-bold text-ink">Not passed this time</p>
                  <p className="mt-1 text-sm text-muted">
                    Score {result && (result.maxScore ? formatScore(result.score, result.maxScore) : formatNumber(result.score))}
                    {passingScore != null && ` · pass mark ${formatNumber(passingScore)}`}
                  </p>
                </div>
              </>
            )}
            <div className="flex flex-wrap gap-3">
              {canStart && (
                <Button
                  onClick={() => {
                    setResult(null);
                    setAttemptId(null);
                    setDeadline(null);
                    setPhase("intro");
                  }}
                >
                  Start another attempt
                </Button>
              )}
              <Button variant="secondary" onClick={() => router.push("/portal/student/quizzes")}>
                Back to quizzes
              </Button>
            </div>
          </CardBody>
        </Card>
        <AttemptsHistory attempts={history} />
      </div>
    );
  }

  // ---- Taking the quiz
  if (phase === "taking") {
    return (
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader
            as="h2"
            title="Your answers"
            description="Answer every question, then submit. You cannot change an attempt after submitting."
            actions={
              secondsLeft !== null && (
                <p className="flex items-center gap-1.5 font-semibold text-ink tabular-nums" role="timer" aria-live="off">
                  <Hourglass className="size-4" strokeWidth={1.75} aria-hidden />
                  {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")} left
                </p>
              )
            }
          />
          <CardBody className="flex flex-col gap-6">
            {questions.length === 0 ? (
              <p className="text-sm text-muted">This quiz has no questions yet.</p>
            ) : (
              questions.map((question, index) => (
                <fieldset key={question.id} className="flex flex-col gap-2">
                  <legend className="font-semibold text-ink">
                    <span className="text-muted">{index + 1}.</span> {question.prompt}
                  </legend>
                  {question.type === "SHORT" ? (
                    <Textarea
                      rows={4}
                      value={answers[question.id] ?? ""}
                      onChange={(event) => answer(question.id, event.target.value)}
                      aria-label={`Answer to question ${index + 1}`}
                    />
                  ) : (
                    <div className="flex flex-col gap-2">
                      {(question.type === "TRUE_FALSE" && (question.options?.length ?? 0) === 0 ? ["True", "False"] : question.options ?? []).map((option, optionIndex) => {
                        const optionId = `${question.id}-${optionIndex}`;
                        return (
                          <label key={optionId} htmlFor={optionId} className="flex cursor-pointer items-center gap-3 rounded-control border border-line px-4 py-3 text-sm text-ink transition-colors hover:border-ink-300 has-checked:border-red has-checked:bg-red-50">
                            <input id={optionId} type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => answer(question.id, option)} className="size-4 accent-red" />
                            {option}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </fieldset>
              ))
            )}
            <FormError error={submitError} />
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setConfirmOpen(true)} disabled={submitting}>
                Submit answers
              </Button>
              <p className="self-center text-sm text-muted">{unanswered} of {questions.length} not answered</p>
            </div>
          </CardBody>
        </Card>
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          pending={submitting}
          onConfirm={() => void send()}
          title="Submit this attempt?"
          description={
            unanswered > 0
              ? `${unanswered} question${unanswered === 1 ? "" : "s"} still unanswered. Unanswered questions score zero.`
              : "All questions are answered."
          }
          confirmLabel="Submit attempt"
        />
      </div>
    );
  }

  // ---- Intro
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader as="h2" title="Before you start" />
        <CardBody className="flex flex-col gap-4">
          {description && <p className="text-sm leading-relaxed text-ink-700">{description}</p>}
          <dl className="grid gap-3 text-sm sm:grid-cols-4">
            <Fact label="Questions" value={questions.length} />
            <Fact label="Pass mark" value={passingScore != null ? formatNumber(passingScore) : "—"} />
            <Fact label="Time limit" value={limit ? `${Math.round(limit / 60)} min` : "None"} />
            <Fact label="Attempts" value={`${used}${max > 0 ? ` of ${formatNumber(maxAttempts)}` : ""} used`} />
          </dl>
          <FormError error={startError} />
          {!canStart ? (
            <FormMessage type="error">You have used every attempt for this quiz.</FormMessage>
          ) : (
            <div>
              <Button onClick={() => void start()} loading={starting} disabled={questions.length === 0}>
                {inProgressId ? "Continue attempt" : "Start attempt"}
              </Button>
            </div>
          )}
        </CardBody>
      </Card>
      <AttemptsHistory attempts={history} />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <dt className="font-semibold text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink tabular-nums">{value}</dd>
    </div>
  );
}

function AttemptsHistory({ attempts }: { attempts: AttemptView[] }) {
  const sorted = attempts.filter((attempt) => attempt.status !== "IN_PROGRESS").sort((a, b) => b.attemptNo - a.attemptNo);
  const [reviewId, setReviewId] = useState<string | null>(null);
  if (sorted.length === 0) return null;
  return (
    <Card>
      <CardHeader as="h2" title="Earlier attempts" description="Your best score is kept." />
      <CardBody>
        <ul className="flex flex-col divide-y divide-line">
          {sorted.map((attempt) => (
            <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
              <div>
                <p className="font-medium text-ink">Attempt {attempt.attemptNo}</p>
                <p className="text-muted">{attempt.submittedAt ? formatDateTime(attempt.submittedAt) : "In progress"}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold text-ink tabular-nums">
                  {attempt.score == null ? "—" : attempt.maxScore ? formatScore(attempt.score, attempt.maxScore) : formatNumber(attempt.score)}
                </span>
                <StatusBadge status={attempt.status} size="sm" />
                <button
                  type="button"
                  onClick={() => setReviewId((current) => (current === attempt.id ? null : attempt.id))}
                  aria-expanded={reviewId === attempt.id}
                  className="rounded text-xs font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {reviewId === attempt.id ? "Hide review" : `Review attempt ${attempt.attemptNo}`}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <AttemptReviewPanel attemptId={reviewId} onClose={() => setReviewId(null)} />
      </CardBody>
    </Card>
  );
}

/** The graded attempt, wherever the API put it (`{attempt}`, `{data:{attempt}}` or the attempt itself). */
function readAttempt(body: unknown): AttemptView | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const attempt = (record.attempt ?? (record.data && typeof record.data === "object" ? (record.data as Record<string, unknown>).attempt ?? record.data : null) ?? body) as Record<string, unknown>;
  if (typeof attempt.id !== "string") return null;
  const score = attempt.score == null ? null : Number(attempt.score);
  const maxScore = attempt.maxScore == null ? null : Number(attempt.maxScore);
  return {
    id: attempt.id,
    status: typeof attempt.status === "string" ? attempt.status : "SUBMITTED",
    attemptNo: Number(attempt.attemptNo) || 0,
    score: Number.isFinite(score) ? score : null,
    maxScore: Number.isFinite(maxScore) ? maxScore : null,
    passed: typeof attempt.passed === "boolean" ? attempt.passed : null,
    startedAt: typeof attempt.startedAt === "string" ? attempt.startedAt : null,
    submittedAt: typeof attempt.submittedAt === "string" ? attempt.submittedAt : null,
  };
}
