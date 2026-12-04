"use client";

// Maintenance switch: turning it on replaces every public page with the
// maintenance notice within a page load. Staff keep browsing by default.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink, Loader2, Power, TriangleAlert } from "lucide-react";
import { Button, Card, CardBody, CardHeader, Field, Input, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { apiSend, errorMessage } from "@/lib/client/api";
import type { Maintenance } from "@/lib/services/maintenance";
import { cn } from "@/components/ui/cn";

export function MaintenanceControl({ initial }: { initial: Maintenance }) {
  const router = useRouter();
  const toast = useToast();
  const [state, setState] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();

  const set = <K extends keyof Maintenance>(key: K, value: Maintenance[K]) => setState((s) => ({ ...s, [key]: value }));

  async function save(next: Maintenance = state, { silent = false } = {}) {
    setSaving(true);
    try {
      const saved = await apiSend<{ value: Maintenance }>("/api/admin/settings/maintenance", "PUT", { value: next });
      setState(saved.value);
      if (!silent) toast.push({
        tone: "success",
        title: next.enabled ? "Maintenance mode on" : "Site is live again",
        description: next.enabled ? "Visitors now see the maintenance notice." : "Every public page is back.",
      });
      startTransition(() => router.refresh());
    } catch (err) {
      toast.push({ tone: "error", title: "Could not save", description: errorMessage(err) });
      setState(initial);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <Card>
        <CardHeader title="Site status" description="Applies to every public page: home, courses, divisions, tutorials, contact." />
        <CardBody className="flex flex-col gap-5">
          <div
            className={cn(
              "flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between",
              state.enabled ? "border-amber-300 bg-amber-50" : "border-emerald-200 bg-emerald-50"
            )}
          >
            <div className="flex items-start gap-3">
              <span className={cn("mt-0.5 inline-flex size-9 items-center justify-center rounded-full", state.enabled ? "bg-amber-400 text-amber-950" : "bg-emerald-600 text-white")}>
                {state.enabled ? <TriangleAlert className="size-4" aria-hidden /> : <Power className="size-4" aria-hidden />}
              </span>
              <div>
                <p className="font-semibold text-ink">{state.enabled ? "Maintenance mode is ON" : "Site is live"}</p>
                <p className="text-sm text-muted">
                  {state.enabled ? "The public sees the notice below. Portals stay open." : "Visitors see the normal website."}
                </p>
              </div>
            </div>
            <Button
              variant={state.enabled ? "secondary" : "primary"}
              disabled={saving}
              onClick={() => save({ ...state, enabled: !state.enabled })}
              leftIcon={saving ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}
            >
              {state.enabled ? "Bring the site back" : "Start maintenance"}
            </Button>
          </div>

          <Field label="Notice heading" htmlFor="m-title" hint="Shown in large type on the maintenance page.">
            <Input id="m-title" value={state.title} maxLength={90} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="Message" htmlFor="m-message" hint="Tell people what is happening and that they will be notified.">
            <Textarea id="m-message" rows={3} value={state.message} maxLength={500} onChange={(e) => set("message", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Expected back (optional)" htmlFor="m-until" hint="Free text, e.g. “Today 6:00 PM PKT”.">
              <Input id="m-until" value={state.until ?? ""} maxLength={40} onChange={(e) => set("until", e.target.value || null)} />
            </Field>
            <div className="flex items-end">
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-accent)]"
                  checked={state.allowStaff}
                  onChange={(e) => set("allowStaff", e.target.checked)}
                />
                Let signed-in staff preview the site
              </label>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => save()} disabled={saving} variant="secondary" leftIcon={saving ? <Loader2 className="size-4 animate-spin" /> : undefined}>
              Save notice
            </Button>
            <Link href="/maintenance" target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline">
              Preview the page <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="What still works" />
        <CardBody className="flex flex-col gap-3 text-sm text-muted">
          <p>Student and mentor portals stay online — they see the notice only on the public site.</p>
          <p>Sign-in, payments proof uploads and portal data are unaffected.</p>
          <p>Turning maintenance off restores every page immediately; nothing is rebuilt or deployed.</p>
        </CardBody>
      </Card>
    </div>
  );
}
