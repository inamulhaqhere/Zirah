"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { Alert, Button, Field, Select, Textarea } from "@/components/ui";

const DECISIONS = [
  { value: "UNDER_REVIEW", label: "Mark under review" },
  { value: "WAITLISTED", label: "Waitlist" },
  { value: "ADMITTED", label: "Admit" },
  { value: "DECLINED", label: "Decline" },
] as const;

export function DecisionPanel({
  id,
  status,
  decisionNote,
  canConvert,
  converted,
  convertedStudentId,
}: {
  id: string;
  status: string;
  decisionNote: string | null;
  canConvert: boolean;
  converted: boolean;
  convertedStudentId: string | null;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState<string>(status === "SUBMITTED" ? "UNDER_REVIEW" : status);
  const [note, setNote] = useState(decisionNote ?? "");
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState<"decide" | "convert" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function send(url: string, body: unknown, kind: "decide" | "convert") {
    setBusy(kind);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-requested-with": "zirah" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? "That action could not be saved.");
      setDone(kind === "convert" ? "Applicant converted to an enrolled student." : `Decision saved: ${String(data?.status ?? choice).toLowerCase()}.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That action could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-card border border-border bg-surface p-5">
      <h2 className="font-display text-lg text-text">Decision</h2>
      {done ? <Alert variant="success" className="mt-3">{done}</Alert> : null}
      {error ? <Alert variant="danger" className="mt-3">{error}</Alert> : null}

      <div className="mt-4 space-y-4">
        <Field label="Outcome">
          {(ctx) => (
            <Select id={ctx.id} value={choice} onChange={(e) => setChoice(e.target.value)}>
              {DECISIONS.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Note to the applicant" hint="Shown on their status page and included in the email.">
          {(ctx) => <Textarea id={ctx.id} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />}
        </Field>
        <label className="flex items-start gap-2.5 text-sm text-text">
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-accent)]" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          Email the applicant this decision
        </label>
        <Button
          variant="accent"
          className="w-full"
          disabled={busy !== null}
          onClick={() => send(`/api/admin/applications/${id}/decision`, { status: choice, note: note.trim() || undefined, notify }, "decide")}
          leftIcon={busy === "decide" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : undefined}
        >
          {busy === "decide" ? "Saving…" : "Save decision"}
        </Button>

        <div className="border-t border-border pt-4">
          {converted ? (
            <p className="text-sm text-muted">
              Converted to a student account.{" "}
              {convertedStudentId ? <a href={`/admin/students/${convertedStudentId}`} className="font-medium text-accent underline-offset-4 hover:underline">Open the student record</a> : null}
            </p>
          ) : (
            <>
              <Button
                variant="secondary"
                className="w-full"
                disabled={!canConvert || busy !== null}
                onClick={() => send(`/api/admin/applications/${id}/convert`, {}, "convert")}
                leftIcon={busy === "convert" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
              >
                {busy === "convert" ? "Converting…" : "Convert to enrolled student"}
              </Button>
              <p className="mt-2 text-xs leading-relaxed text-subtle">
                {canConvert
                  ? "Creates the student account (emails a set-password link) and enrolls them in the chosen course. Paid courses start as payment pending."
                  : "Admit the applicant first — conversion is only available after an admit decision."}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
