"use client";

// Admin control for a course cover image. The bytes live in Postgres and are served by
// `/api/public/courses/<slug>/thumbnail`; this component only picks, previews and removes them.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, FormMessage } from "@/components/ui";
import { apiSend, apiUpload, errorMessage, unwrapData } from "@/lib/client/api";

const MAX_BYTES = 3 * 1024 * 1024;
const ACCEPT = "image/png,image/jpeg,image/webp";
const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"]);

export function CourseCoverUploader({ courseId, title, initialUrl }: { courseId: string; title: string; initialUrl: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(initialUrl);
  const [pending, setPending] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    if (!ALLOWED.has(file.type)) {
      setError("Use a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Cover images are limited to 3 MB.");
      return;
    }
    setPending("upload");
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const saved = unwrapData<{ thumbnailUrl: string | null }>(await apiUpload(`/api/courses/${courseId}/thumbnail`, form));
      setUrl(saved?.thumbnailUrl ?? null);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "The cover could not be uploaded. Try again."));
    } finally {
      setPending(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = async () => {
    setPending("remove");
    setError(null);
    try {
      await apiSend(`/api/courses/${courseId}/thumbnail`, "DELETE");
      setUrl(null);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "The cover could not be removed. Try again."));
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] sm:items-start">
      <div className="flex aspect-[16/9] items-center justify-center overflow-hidden rounded-card border border-line bg-mist text-center text-sm text-muted">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- streamed by our own route at a fixed card size
          <img src={url} alt={`${title} cover`} className="h-full w-full object-cover" />
        ) : (
          <span className="px-4">No cover image yet</span>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">Shown on the catalogue card and the public course page. PNG, JPEG or WebP, up to 3 MB.</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" loading={pending === "upload"} disabled={pending !== null} onClick={() => inputRef.current?.click()}>
            {url ? "Replace cover" : "Upload cover"}
          </Button>
          {url && (
            <Button type="button" variant="ghost" size="sm" loading={pending === "remove"} disabled={pending !== null} onClick={() => void remove()}>
              Remove
            </Button>
          )}
        </div>
        {error && <FormMessage type="error">{error}</FormMessage>}
      </div>
    </div>
  );
}
