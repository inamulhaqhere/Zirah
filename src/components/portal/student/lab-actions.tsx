"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, FormMessage, Textarea } from "@/components/ui";
import { FormError } from "@/components/auth/form-helpers";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { FileUploadButton, type UploadedFile } from "@/components/portal/file-upload-button";
import { apiSend } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/use-submit";

export interface LabActionsProps {
  labId: string;
  /** Null when the lab was never started; otherwise the completion status. */
  status: string | null;
}

/** Starts a lab and submits the finished work (notes and, optionally, a file). */
export function LabActions({ labId, status }: LabActionsProps) {
  const router = useRouter();
  const started = status !== null;
  const finished = status === "COMPLETED" || status === "PENDING_REVIEW";
  const [submitOpen, setSubmitOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<UploadedFile | null>(null);

  const refresh = () => router.refresh();

  const { submit: start, pending: starting, error: startError } = useSubmit(() => apiSend(`/api/student/labs/${encodeURIComponent(labId)}/start`), { onSuccess: refresh });

  const { submit: send, pending: submitting, error: submitError } = useSubmit(
    () => apiSend(`/api/student/labs/${encodeURIComponent(labId)}/submit`, "POST", { ...(notes.trim() ? { notes: notes.trim() } : {}), ...(file ? { fileAssetId: file.id } : {}) }),
    { onSuccess: () => { setSubmitOpen(false); refresh(); } }
  );

  if (finished) return null;

  const empty = !notes.trim() && !file;

  return (
    <div className="flex flex-col items-start gap-3">
      {!started ? (
        <>
          <Button size="sm" onClick={() => void start()} loading={starting}>
            Start lab
          </Button>
          <FormError error={startError} />
        </>
      ) : (
        <Button size="sm" onClick={() => setSubmitOpen(true)}>
          Submit lab
        </Button>
      )}

      <ConfirmDialog
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        onConfirm={() => void send()}
        pending={submitting}
        disabled={empty}
        title="Submit your lab work"
        description="Add a note about what you did and, if the lab asks for it, your file."
        confirmLabel="Submit lab"
        error={submitError}
      >
        <div className="flex flex-col gap-4">
          <Field label="What you did" required htmlFor={`lab-${labId}-notes`} hint="A few lines on your approach and the result.">
            <Textarea id={`lab-${labId}-notes`} rows={5} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          <Field label="Your file" hint={file?.fileName ?? undefined}>
            <FileUploadButton category="lab" onUploaded={setFile} />
          </Field>
          {empty && <FormMessage type="error">Add a note or upload a file before submitting.</FormMessage>}
        </div>
      </ConfirmDialog>
    </div>
  );
}
