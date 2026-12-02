"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Link2, FileText, Upload } from "lucide-react";
import { Alert, Button, Field, FormMessage, Input, Textarea } from "@/components/ui";
import { FormError } from "@/components/auth/form-helpers";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { FileUploadButton, type UploadedFile } from "@/components/portal/file-upload-button";
import { apiSend } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/use-submit";
import { safeUrl, type AssignmentItem } from "@/lib/client/student";

type Mode = "text" | "url" | "file";

const MODES: { key: Mode; label: string; icon: typeof Link2 }[] = [
  { key: "text", label: "Write text", icon: FileText },
  { key: "url", label: "Share a link", icon: Link2 },
  { key: "file", label: "Upload a file", icon: Upload },
];

const DEFAULT_MODE: Record<string, Mode> = { TEXT: "text", URL: "url", FILE: "file" };

/** Submits one assignment: written text, a link, or an uploaded file. */
export function SubmitAssignmentForm({ assignmentId, type }: { assignmentId: string; type?: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(DEFAULT_MODE[type ?? ""] ?? "text");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [done, setDone] = useState(false);
  // Validation messages only appear after the first submit attempt: showing them while the
  // form is still empty paints every field red before the student types anything.
  const [attempted, setAttempted] = useState(false);

  const { submit, pending, error } = useSubmit<{ ok?: boolean }>(() =>
    apiSend(`/api/student/assignments/${encodeURIComponent(assignmentId)}/submit`, "POST",
      mode === "text" ? { text: text.trim() } : mode === "url" ? { url: url.trim() } : { fileAssetId: file?.id }),
  { onSuccess: () => { setDone(true); router.refresh(); } });

  const problem =
    mode === "text" ? (text.trim() ? null : "Write your answer before submitting.") :
    mode === "url" ? (safeUrl(url.trim()) ? null : "Enter a full link starting with http:// or https://.") :
    file ? null : "Upload your file before submitting.";

  if (done) {
    return (
      <Alert variant="success" title="Submitted">
        <p>Your mentor will review it and share feedback here.</p>
      </Alert>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        setAttempted(true);
        if (!problem) void submit();
      }}
    >
      <div role="group" aria-label="How to submit" className="flex flex-wrap gap-2">
        {MODES.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setMode(option.key)}
            aria-pressed={mode === option.key}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              mode === option.key ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:bg-mist"
            }`}
          >
            <option.icon className="size-4" strokeWidth={1.75} aria-hidden />
            {option.label}
          </button>
        ))}
      </div>

      {mode === "text" && (
        <Field label="Your answer" required htmlFor="submission-text" error={attempted ? problem : undefined}>
          <Textarea id="submission-text" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
      )}
      {mode === "url" && (
        <Field label="Link to your work" required htmlFor="submission-url" hint="Paste a link to a document, repository or shared drive." error={attempted ? problem : undefined}>
          <Input id="submission-url" type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
        </Field>
      )}
      {mode === "file" && (
        <Field label="Your file" required hint="PDF, documents, archives or images." error={attempted ? problem : undefined}>
          <FileUploadButton category="submission" onUploaded={setFile} />
          {file && (
            <p className="text-sm text-ink" role="status">
              <CircleCheck className="mr-1 inline size-4 text-success-600" strokeWidth={1.75} aria-hidden />
              {file.fileName ?? "File uploaded"}
            </p>
          )}
        </Field>
      )}

      <FormError error={error} />
      <div>
        <Button type="submit" loading={pending} disabled={pending}>
          Submit assignment
        </Button>
      </div>
    </form>
  );
}
