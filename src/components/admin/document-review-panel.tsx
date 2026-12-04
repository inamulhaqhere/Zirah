"use client";

import { useState } from "react";
import { Check, FileText, Loader2, MailWarning, X } from "lucide-react";
import { cn } from "@/components/ui";
import { DOCUMENT_SLOTS, documentProgress, fillSlots } from "@/lib/apply-document-slots";

export type StaffDocument = {
  id: string;
  kind: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  reviewedByName: string | null;
};

function size(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Who it is for: a reviewer with forty applications open and one minute per file.
 * One job: see what is missing, open what is there, and leave a stamp the next person can trust.
 */
export function DocumentReviewPanel({ applicationId, documents }: { applicationId: string; documents: StaffDocument[] }) {
  const [rows, setRows] = useState(documents);
  const [busy, setBusy] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const progress = documentProgress(rows);
  const filled = fillSlots(rows);

  async function toggle(doc: StaffDocument, checked: boolean) {
    setBusy(doc.id);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/applications/${applicationId}/documents/${doc.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checked, note: checked ? noteDraft[doc.id] ?? doc.reviewNote ?? null : null }),
      });
      const json = (await res.json().catch(() => null)) as
        | { data?: { reviewedAt: string | null; reviewNote: string | null; reviewedByName: string | null }; error?: { message?: string } }
        | null;
      if (!res.ok || !json?.data) throw new Error(json?.error?.message ?? "That review could not be saved.");
      setRows((list) => list.map((d) => (d.id === doc.id ? { ...d, ...json.data! } : d)));
    } catch (error) {
      setMessage({ tone: "bad", text: error instanceof Error ? error.message : "That review could not be saved." });
    } finally {
      setBusy(null);
    }
  }

  async function requestMissing() {
    setBusy("request");
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/applications/${applicationId}/request-documents`, { method: "POST" });
      const json = (await res.json().catch(() => null)) as { data?: { sent: boolean; missing: string[]; error?: string }; error?: { message?: string } } | null;
      if (!res.ok || !json?.data) throw new Error(json?.error?.message ?? "The email could not be sent.");
      if (json.data.sent) setMessage({ tone: "ok", text: `Asked for: ${json.data.missing.join(", ")}.` });
      else setMessage({ tone: "bad", text: json.data.error ?? "The email could not be sent." });
    } catch (error) {
      setMessage({ tone: "bad", text: error instanceof Error ? error.message : "The email could not be sent." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg text-text">Documents</h2>
          <p className={cn("text-xs font-medium", progress.complete ? "text-success-700" : "text-muted")}>
            {progress.have} of {progress.required} required on file · {rows.filter((d) => d.reviewedAt).length} of {rows.length} reviewed
          </p>
        </div>
        <button
          type="button"
          onClick={requestMissing}
          disabled={busy === "request" || progress.complete || rows.length === 0 ? progress.complete : false}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
        >
          {busy === "request" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <MailWarning className="size-3.5" aria-hidden />}
          Request missing documents
        </button>
      </div>

      {message ? (
        <p className={cn("rounded-lg px-3 py-2 text-sm", message.tone === "ok" ? "bg-success-50 text-success-700" : "bg-danger-50 text-danger-600")} role="status">
          {message.text}
        </p>
      ) : null}

      <ul className="divide-y divide-border rounded-card border border-border">
        {filled.map(({ slot, docs }) => {
          const doc = docs[0];
          return (
            <li key={slot.key} className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-text">
                  {doc ? <FileText className="size-4 shrink-0 text-muted" aria-hidden /> : <X className="size-4 shrink-0 text-danger-600" aria-hidden />}
                  {slot.label}
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase", slot.required ? "bg-mist text-muted" : "text-subtle")}>
                    {slot.required ? "Required" : "Optional"}
                  </span>
                  {doc?.reviewedAt ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2 py-0.5 text-[11px] font-semibold text-success-700">
                      <Check className="size-3" aria-hidden />
                      {doc.reviewedByName ?? "Reviewed"}
                    </span>
                  ) : null}
                </p>
                {doc ? (
                  <p className="mt-0.5 break-words text-xs text-muted">
                    <a
                      href={`/api/admin/applications/${applicationId}/documents/${doc.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-accent hover:underline"
                    >
                      {doc.fileName}
                    </a>{" "}
                    · {size(doc.sizeBytes)} · {doc.createdAt.slice(0, 10)}
                    {doc.reviewNote ? ` · “${doc.reviewNote}”` : ""}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-subtle">{slot.hint}</p>
                )}
              </div>
              {doc ? (
                <div className="flex shrink-0 items-center gap-2">
                  <input
                    type="text"
                    value={noteDraft[doc.id] ?? doc.reviewNote ?? ""}
                    onChange={(e) => setNoteDraft((n) => ({ ...n, [doc.id]: e.target.value }))}
                    placeholder="Note (optional)"
                    aria-label={`Review note for ${slot.label}`}
                    className="w-36 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text"
                  />
                  <button
                    type="button"
                    onClick={() => toggle(doc, !doc.reviewedAt)}
                    disabled={busy === doc.id}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
                      doc.reviewedAt ? "bg-mist text-muted hover:text-text" : "bg-accent text-accent-fg hover:opacity-90",
                    )}
                  >
                    {busy === doc.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                    {doc.reviewedAt ? "Undo" : "Checked"}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-subtle">
        Slots follow the checklist the applicant saw ({DOCUMENT_SLOTS.filter((s) => s.required).length} required). “Request missing
        documents” emails a private upload link for exactly what is absent.
      </p>
    </div>
  );
}
