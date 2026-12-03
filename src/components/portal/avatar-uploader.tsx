"use client";

// Self-service profile photo. Reads the file in the browser (2 MB cap), previews it,
// then stores it through the API so it follows the account to every portal.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiSend, errorMessage } from "@/lib/client/api";
import { Avatar } from "@/components/ui/avatar";

const MAX = 2 * 1024 * 1024;
const OK = new Set(["image/png", "image/jpeg", "image/webp"]);

export function AvatarUploader({ name, userId, hasPhoto }: { name: string; userId: string; hasPhoto: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [version, setVersion] = useState(() => Date.now());

  const src = preview ?? (hasPhoto ? `/api/avatars/${userId}?v=${version}` : null);

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!OK.has(file.type)) return toast.push({ tone: "error", title: "Unsupported file", description: "Use a PNG, JPEG or WebP image." });
    if (file.size > MAX) return toast.push({ tone: "error", title: "Too large", description: "Profile photos are limited to 2 MB." });

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    setPreview(dataUrl);
    setBusy(true);
    try {
      const saved = await apiSend<{ updatedAt: string }>("/api/avatars/me", "POST", { dataUrl });
      setVersion(new Date(saved.updatedAt).getTime());
      setPreview(null);
      toast.push({ tone: "success", title: "Photo updated", description: "It now shows in the portal header." });
      router.refresh();
    } catch (err) {
      setPreview(null);
      toast.push({ tone: "error", title: "Could not save the photo", description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await apiSend("/api/avatars/me", "DELETE");
      setPreview(null);
      setVersion(Date.now());
      toast.push({ tone: "success", title: "Photo removed" });
      router.refresh();
    } catch (err) {
      toast.push({ tone: "error", title: "Could not remove the photo", description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar name={name} src={src} size="xl" className="ring-4 ring-white shadow-sm" />
        {busy ? (
          <span className="absolute inset-0 inline-flex items-center justify-center rounded-full bg-ink/50 text-white">
            <Loader2 className="size-5 animate-spin" />
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={busy} leftIcon={<Camera className="size-4" />}>
            {src ? "Change photo" : "Add photo"}
          </Button>
          {src ? (
            <Button type="button" size="sm" variant="ghost" onClick={remove} disabled={busy} leftIcon={<Trash2 className="size-4" />}>
              Remove
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted">PNG, JPEG or WebP · up to 2 MB. Used in the header and on your profile.</p>
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} className="sr-only" aria-label="Upload profile photo" />
    </div>
  );
}
