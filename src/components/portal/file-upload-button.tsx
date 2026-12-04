"use client";

import { useRef, useState } from "react";
import { Button, FormMessage } from "@/components/ui";
import { apiUpload, errorMessage, unwrapData } from "@/lib/client/api";

export interface UploadedFile {
  id: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface FileUploadButtonProps {
  /** `category` sent with the file (the server validates it). */
  category: string;
  /** Called once the file is stored; receives the file asset to send with the form. */
  onUploaded: (file: UploadedFile) => void;
  /** HTML `accept` list, e.g. `application/pdf`. */
  accept?: string;
  label?: string;
  disabled?: boolean;
  id?: string;
  /** Wrap the button in a drop area ("Drag a file here, or choose one"). */
  dropzone?: string;
  /** Marks the asset openly readable. The server only honours it for settings managers. */
  publicAsset?: boolean;
}

/** Uploads one file through `POST /api/files` and hands the stored file asset back. */
export function FileUploadButton({
  category,
  onUploaded,
  accept,
  label = "Upload file",
  disabled = false,
  id,
  dropzone,
  publicAsset = false,
}: FileUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const pick = () => inputRef.current?.click();

  const upload = async (file: File) => {
    setPending(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("category", category);
      if (publicAsset) form.append("public", "true");
      const stored = unwrapData<UploadedFile>(await apiUpload("/api/files", form));
      if (!stored?.id) throw new Error("The upload did not finish. Try again.");
      onUploaded(stored);
    } catch (err) {
      setError(errorMessage(err, "The file could not be uploaded. Try again."));
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <div
        onDragOver={(event) => {
          if (disabled) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          if (disabled) return;
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) void upload(file);
        }}
        className={
          dropzone
            ? `rounded-card border border-dashed px-4 py-4 text-center text-sm transition-colors ${
                dragging ? "border-ink-500 bg-mist" : "border-line bg-surface"
              }`
            : undefined
        }
      >
        <Button type="button" variant="secondary" size="sm" onClick={pick} loading={pending} disabled={disabled}>
          {label}
        </Button>
        {dropzone && <p className="mt-2 text-muted">{dropzone}</p>}
      </div>
      {error && <FormMessage type="error">{error}</FormMessage>}
    </div>
  );
}
