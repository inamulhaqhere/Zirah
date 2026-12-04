"use client";

// Compose and broadcast an announcement. Posting one puts a banner in the chosen
// portals immediately and drops a notification in every targeted user's bell.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Megaphone, Pin, PinOff, Send, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Field, Input, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiSend, errorMessage } from "@/lib/client/api";
import { formatDate } from "@/lib/client/format";
import type { AnnouncementRow } from "@/lib/services/announcements";
import { cn } from "@/components/ui/cn";

const AUDIENCES = [
  { value: "ALL", label: "Everyone (students, mentors, admins)" },
  { value: "STUDENT", label: "Students only" },
  { value: "MENTOR", label: "Mentors only" },
  { value: "ADMIN", label: "Admins only" },
];

const TONES = [
  { value: "INFO", label: "Info" },
  { value: "SUCCESS", label: "Good news" },
  { value: "WARNING", label: "Warning" },
  { value: "CRITICAL", label: "Urgent" },
];

export function AnnouncementManager({ initial }: { initial: AnnouncementRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    body: "",
    audience: "ALL",
    tone: "INFO",
    href: "",
    isPublic: false,
    pinned: false,
    endsAt: "",
  });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.title.trim().length < 3) return setError("Give the announcement a title.");
    if (form.body.trim().length < 3) return setError("Write the message people will read.");
    setSaving(true);
    try {
      const created = await apiSend<AnnouncementRow>("/api/admin/announcements", "POST", {
        title: form.title,
        body: form.body,
        audience: form.audience,
        tone: form.tone,
        href: form.href.trim() || null,
        isPublic: form.isPublic,
        pinned: form.pinned,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      });
      setRows((prev) => [created, ...prev]);
      setForm({ title: "", body: "", audience: "ALL", tone: "INFO", href: "", isPublic: false, pinned: false, endsAt: "" });
      toast.push({ tone: "success", title: "Announcement sent", description: "It is now showing in the chosen portals." });
      startTransition(() => router.refresh());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function patch(row: AnnouncementRow, data: Partial<AnnouncementRow>) {
    try {
      const updated = await apiSend<AnnouncementRow>(`/api/admin/announcements/${row.id}`, "PATCH", data);
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
      startTransition(() => router.refresh());
    } catch (err) {
      toast.push({ tone: "error", title: "Could not update", description: errorMessage(err) });
    }
  }

  async function remove(row: AnnouncementRow) {
    try {
      await apiSend(`/api/admin/announcements/${row.id}`, "DELETE");
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast.push({ tone: "success", title: "Announcement removed" });
      startTransition(() => router.refresh());
    } catch (err) {
      toast.push({ tone: "error", title: "Could not remove", description: errorMessage(err) });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
      <Card>
        <CardHeader
          title="New announcement"
          description="Shows as a banner in the portals and lands in every targeted user's bell."
        />
        <CardBody>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Title" htmlFor="ann-title" required>
              <Input id="ann-title" value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={140} placeholder="Eid break: classes resume 6 Dec" />
            </Field>
            <Field label="Message" htmlFor="ann-body" required hint="Two or three lines read best on a phone.">
              <Textarea id="ann-body" rows={4} value={form.body} onChange={(e) => set("body", e.target.value)} maxLength={4000} placeholder="Campus stays closed from 4 to 5 December. Recorded sessions are in the library." />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Audience" htmlFor="ann-audience">
                <Select id="ann-audience" value={form.audience} onChange={(e) => set("audience", e.target.value)}>
                  {AUDIENCES.map((a) => (
                    <option key={a.value} value={a.value}>{a.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Tone" htmlFor="ann-tone">
                <Select id="ann-tone" value={form.tone} onChange={(e) => set("tone", e.target.value)}>
                  {TONES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Link (optional)" htmlFor="ann-href" hint="Where 'Read' points, e.g. /courses.">
                <Input id="ann-href" value={form.href} onChange={(e) => set("href", e.target.value)} placeholder="/courses" />
              </Field>
              <Field label="Expires (optional)" htmlFor="ann-ends" hint="Hidden after this moment.">
                <Input id="ann-ends" type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
              </Field>
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-mist/60 p-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.isPublic} onChange={(e) => set("isPublic", e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
                Also show on the public website
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.pinned} onChange={(e) => set("pinned", e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
                Pin to the top
              </label>
            </div>
            {error ? <p className="text-sm font-medium text-red-700">{error}</p> : null}
            <Button type="submit" disabled={saving} leftIcon={saving ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}>
              {saving ? "Sending…" : "Send announcement"}
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={`Sent (${rows.length})`} description="Newest first. Pinned notices stay at the top of the portal." />
        <CardBody className="p-0">
          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No announcements yet" description="Send the first one and it appears in every targeted portal." icon={Megaphone} />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{row.title}</p>
                      {row.pinned ? <Badge variant="green" glyph>Pinned</Badge> : null}
                      <Badge variant="neutral">{row.audience.toLowerCase()}</Badge>
                      <Badge variant={row.tone === "CRITICAL" ? "red" : row.tone === "WARNING" ? "amber" : row.tone === "SUCCESS" ? "green" : "blue"} glyph>{row.tone.toLowerCase()}</Badge>
                      {row.isPublic ? <Badge variant="neutral">public</Badge> : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">{row.body}</p>
                    <p className="mt-1 text-xs text-muted">
                      {row.authorName ?? "Admin"} · {formatDate(row.startsAt)}
                      {row.endsAt ? ` · ends ${formatDate(row.endsAt)}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => patch(row, { pinned: !row.pinned })}
                      className={cn("rounded-lg p-2 text-muted transition hover:bg-mist hover:text-ink")}
                      aria-label={row.pinned ? "Unpin announcement" : "Pin announcement"}
                      title={row.pinned ? "Unpin" : "Pin"}
                    >
                      {row.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(row)}
                      className="rounded-lg p-2 text-muted transition hover:bg-red-50 hover:text-red-700"
                      aria-label="Delete announcement"
                      title="Delete"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
