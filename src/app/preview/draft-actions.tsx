"use client";

// Actions on the draft preview: publish what is staged, or throw it away.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { apiSend, errorMessage } from "@/lib/client/api";

export function DraftActions({ pending }: { pending: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"publish" | "discard" | null>(null);
  const [error, setError] = useState("");

  const run = async (kind: "publish" | "discard") => {
    setBusy(kind);
    setError("");
    try {
      if (kind === "publish") await apiSend("/api/admin/content/publish", "POST", {});
      else await apiSend("/api/admin/content/drafts", "DELETE", {});
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => run("publish")}
        disabled={busy !== null || pending === 0}
        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
      >
        {busy === "publish" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
        Publish {pending > 0 ? `${pending} change${pending === 1 ? "" : "s"}` : ""}
      </button>
      <button
        type="button"
        onClick={() => run("discard")}
        disabled={busy !== null || pending === 0}
        className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-40"
      >
        {busy === "discard" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RotateCcw className="size-3.5" aria-hidden />}
        Discard drafts
      </button>
      {error ? (
        <p role="alert" className="w-full text-xs text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
