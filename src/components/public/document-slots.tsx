"use client";

import { useRef, useState } from "react";
import { Camera, FileCheck2, Loader2, Paperclip, Trash2, Upload } from "lucide-react";
import { cn } from "@/components/ui";
import { DOCUMENT_SLOTS, MAX_ATTACHMENT_BYTES, fillSlots, type DocumentSlot } from "@/lib/apply-document-slots";

export type Attachment = { id: string; kind: string; fileName: string; sizeBytes: number; createdAt?: string };

function kb(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Who it is for: an applicant on a phone with a marksheet in hand.
 * One job: get each named document into its own slot and see that it landed.
 */

export function DocumentSlots({
  token,
  documents,
  onChange,
  readOnly,
}: {
  token: string | null;
  documents: Attachment[];
  onChange: (next: Attachment[]) => void;
  readOnly?: boolean;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [percent, setPercent] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const filled = fillSlots(documents);

  function upload(slot: DocumentSlot, file: File) {
    if (!token) {
      setErrors((e) => ({ ...e, [slot.key]: "Fill in the first step so we can save your documents." }));
      return;
    }
    setErrors((e) => ({ ...e, [slot.key]: "" }));
    if (file.size === 0) return setErrors((e) => ({ ...e, [slot.key]: "That file is empty." }));
    if (file.size > MAX_ATTACHMENT_BYTES) return setErrors((e) => ({ ...e, [slot.key]: "Each file must be 5 MB or smaller." }));

    const body = new FormData();
    body.append("file", file);
    body.append("kind", slot.kind);
    setBusy(slot.key);
    setPercent(0);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/public/applications/${token}/documents`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) setPercent(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      setBusy(null);
      let saved: Attachment | undefined;
      let message = "That file could not be uploaded.";
      try {
        const json = JSON.parse(xhr.responseText) as { data?: Attachment; error?: { message?: string } };
        saved = json.data;
        if (json.error?.message) message = json.error.message;
      } catch {
        /* non-JSON error page */
      }
      if (xhr.status < 200 || xhr.status >= 300 || !saved) {
        setErrors((e) => ({ ...e, [slot.key]: message }));
        return;
      }
      const kind = saved.kind;
      onChange([...documents.filter((d) => !((kind === "PHOTO" || kind === "RESUME") && d.kind === kind)), saved]);
    };
    xhr.onerror = () => {
      setBusy(null);
      setErrors((e) => ({ ...e, [slot.key]: "The connection dropped. Try again." }));
    };
    xhr.send(body);
  }

  async function remove(slot: DocumentSlot, id: string) {
    if (!token) return;
    setErrors((e) => ({ ...e, [slot.key]: "" }));
    setBusy(slot.key);
    try {
      const res = await fetch(`/api/public/applications/${token}/documents/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(json?.error?.message ?? "That file could not be removed.");
      }
      onChange(documents.filter((d) => d.id !== id));
    } catch (error) {
      setErrors((e) => ({ ...e, [slot.key]: error instanceof Error ? error.message : "That file could not be removed." }));
    } finally {
      setBusy(null);
    }
  }

  const have = filled.filter((f) => f.slot.required && f.docs.length > 0).length;
  const required = filled.filter((f) => f.slot.required).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg text-text">Documents</h3>
        <p className={cn("text-xs font-medium", have === required ? "text-success-700" : "text-muted")}>
          {have} of {required} required documents attached
        </p>
      </div>
      <p className="text-sm text-muted">
        PDF, JPG, PNG or WebP, up to 5 MB each. You can add or replace any of these after submitting too.
      </p>

      <ul className="space-y-2.5">
        {filled.map(({ slot, docs }) => {
          const doc = docs[0];
          const isBusy = busy === slot.key;
          return (
            <li
              key={slot.key}
              className={cn(
                "rounded-card border p-3.5 transition-colors sm:p-4",
                doc ? "border-success-600/40 bg-success-50/40" : "border-border bg-surface",
              )}
              onDragOver={(event) => {
                if (readOnly || !token) return;
                event.preventDefault();
              }}
              onDrop={(event) => {
                if (readOnly) return;
                event.preventDefault();
                const file = event.dataTransfer.files?.[0];
                if (file) upload(slot, file);
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text">
                    {doc ? <FileCheck2 className="size-4 shrink-0 text-success-700" aria-hidden /> : <Paperclip className="size-4 shrink-0 text-subtle" aria-hidden />}
                    {slot.label}
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", slot.required ? "bg-mist text-muted" : "bg-transparent text-subtle")}>
                      {slot.required ? "Required" : "Optional"}
                    </span>
                  </p>
                  {doc ? (
                    <p className="mt-1 break-words text-sm text-muted">
                      {doc.fileName} · {kb(doc.sizeBytes)}
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-muted">{slot.hint}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {doc && !readOnly ? (
                    <button
                      type="button"
                      onClick={() => remove(slot, doc.id)}
                      disabled={isBusy}
                      className="rounded-lg p-2 text-muted transition-colors hover:bg-mist hover:text-danger-600 disabled:opacity-50"
                      aria-label={`Remove ${slot.label}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  ) : null}
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={() => inputs.current[slot.key]?.click()}
                      disabled={isBusy || !token}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-text transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
                    >
                      {isBusy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : slot.capture ? <Camera className="size-3.5" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
                      {isBusy ? `${percent}%` : doc ? "Replace" : "Upload"}
                    </button>
                  ) : null}
                  <input
                    ref={(node) => {
                      inputs.current[slot.key] = node;
                    }}
                    type="file"
                    accept={slot.accept}
                    capture={slot.capture}
                    className="sr-only"
                    aria-label={slot.label}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) upload(slot, file);
                      event.target.value = "";
                    }}
                  />
                </div>
              </div>
              {isBusy ? (
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full bg-accent transition-all" style={{ width: `${percent}%` }} />
                </div>
              ) : null}
              {errors[slot.key] ? (
                <p className="mt-2 text-sm text-danger-600" role="alert">{errors[slot.key]}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
