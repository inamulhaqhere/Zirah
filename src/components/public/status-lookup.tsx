"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, Clock, FileSearch, MailCheck, XCircle } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { cn } from "@/components/ui";

type Status = "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "WAITLISTED" | "ADMITTED" | "DECLINED" | "WITHDRAWN";

type Result = {
  reference: string;
  status: Status;
  firstName: string | null;
  courseTitle: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
};

const STATUS_COPY: Record<Status, { label: string; tone: "info" | "success" | "warning" | "neutral"; line: string; icon: typeof Clock }> = {
  DRAFT: { label: "Draft", tone: "neutral", line: "Started, not submitted yet. Open the emailed link to finish it.", icon: Clock },
  SUBMITTED: { label: "Submitted", tone: "info", line: "Received. The admissions team reviews within three working days.", icon: MailCheck },
  UNDER_REVIEW: { label: "Under review", tone: "info", line: "A mentor team is reading your application now.", icon: FileSearch },
  WAITLISTED: { label: "Waitlisted", tone: "warning", line: "Strong application, but this cohort is full. We contact you if a seat opens.", icon: Clock },
  ADMITTED: { label: "Admitted", tone: "success", line: "You are in. Watch your inbox for login details and next steps.", icon: CircleCheck },
  DECLINED: { label: "Not offered a seat", tone: "neutral", line: "This cohort did not have room. You can apply again for the next intake.", icon: XCircle },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral", line: "You withdrew this application.", icon: XCircle },
};

const TONE_CLASS = {
  info: "bg-info-50 text-info-700 border-info-200",
  success: "bg-success-50 text-success-700 border-success-200",
  warning: "bg-warning-50 text-warning-700 border-warning-200",
  neutral: "bg-mist text-muted border-border",
} as const;

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function StatusLookup() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function lookUp(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/public/applications/status", {
        method: "POST",
        headers: { "content-type": "application/json", "x-requested-with": "zirah" },
        body: JSON.stringify({ reference: reference.trim(), email: email.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? "We could not find that application.");
      setResult(data as Result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not find that application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
      <form onSubmit={lookUp} className="rounded-2xl border border-border bg-surface p-6 sm:p-8" noValidate>
        <h2 className="font-display text-xl text-text">Look up your application</h2>
        <div className="mt-5 space-y-4">
          <Field label="Reference number" hint="For example ZA-2026-K7QM4P." required>
            {(ctx) => (
              <Input
                id={ctx.id}
                aria-describedby={ctx.describedBy}
                value={reference}
                autoComplete="off"
                spellCheck={false}
                placeholder="ZA-2026-"
                className="font-mono uppercase"
                onChange={(e) => setReference(e.target.value.toUpperCase())}
              />
            )}
          </Field>
          <Field label="Email" hint="The address you applied with." required>
            {(ctx) => (
              <Input id={ctx.id} aria-describedby={ctx.describedBy} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            )}
          </Field>
        </div>
        {error ? <Alert variant="danger" className="mt-4">{error}</Alert> : null}
        <Button type="submit" variant="accent" size="lg" className="mt-6 w-full" disabled={busy || reference.trim().length < 6 || email.trim().length < 5}>
          {busy ? "Checking…" : "Check status"}
        </Button>
        <p className="mt-4 text-xs leading-relaxed text-subtle">
          Have the emailed link? It opens your application directly, including a draft you have not submitted.
        </p>
      </form>

      <div aria-live="polite" aria-atomic="true">
        {result ? (
          <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-sm text-muted">{result.reference}</p>
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold", TONE_CLASS[STATUS_COPY[result.status].tone])}>
                {(() => { const Icon = STATUS_COPY[result.status].icon; return <Icon className="size-3.5" aria-hidden />; })()}
                {STATUS_COPY[result.status].label}
              </span>
            </div>
            <h3 className="mt-4 font-display text-2xl leading-tight text-text">
              {result.firstName ? `${result.firstName}, ` : ""}{STATUS_COPY[result.status].line}
            </h3>
            <dl className="mt-6 divide-y divide-border rounded-xl border border-border text-sm">
              <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-subtle">Course</dt><dd className="text-right text-text">{result.courseTitle ?? "Not chosen yet"}</dd></div>
              <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-subtle">Submitted</dt><dd className="tabular-nums text-text">{formatDate(result.submittedAt)}</dd></div>
              <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-subtle">Decision</dt><dd className="tabular-nums text-text">{formatDate(result.decidedAt)}</dd></div>
            </dl>
            {result.decisionNote ? (
              <div className="mt-5 rounded-xl bg-mist p-4 text-sm leading-relaxed text-muted">
                <p className="font-medium text-text">Note from the team</p>
                <p className="mt-1 whitespace-pre-line">{result.decisionNote}</p>
              </div>
            ) : null}
            {result.status === "DECLINED" ? (
              <Link href="/apply" className="mt-5 inline-block text-sm font-medium text-accent underline-offset-4 hover:underline">Apply for the next intake</Link>
            ) : null}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-8 text-sm leading-relaxed text-muted">
            <p className="font-medium text-text">What happens next</p>
            <ol className="mt-3 space-y-2">
              <li>1 — You submit and receive a reference by email.</li>
              <li>2 — A mentor team reviews within three working days.</li>
              <li>3 — We email the decision; it also appears here.</li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
