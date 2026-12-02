"use client";

import { useState } from "react";
import { Award, Check, RotateCcw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/components/ui/cn";

export interface CertificateTemplateValue {
  heading: string;
  presentation: string;
  completion: string;
  signatureLabel: string;
  footerNote: string;
  accent: string;
  layout: "classic" | "modern" | "minimal";
  showSeal: boolean;
}

const LAYOUTS: { id: CertificateTemplateValue["layout"]; label: string; hint: string }[] = [
  { id: "classic", label: "Classic", hint: "Double frame and wordmark" },
  { id: "modern", label: "Modern", hint: "Accent spine, open field" },
  { id: "minimal", label: "Minimal", hint: "One hairline, no flourishes" },
];

const LIMITS: Record<keyof Pick<CertificateTemplateValue, "heading" | "presentation" | "completion" | "signatureLabel" | "footerNote">, number> = {
  heading: 60,
  presentation: 120,
  completion: 120,
  signatureLabel: 60,
  footerNote: 80,
};

const SAMPLE = { student: "Ayesha Rahman", course: "Network Security — NAT-201", date: new Date().toISOString().slice(0, 10), issuer: "Dr. Imran Siddiqui", id: "ZRH-2026-0042" };

function Preview({ value }: { value: CertificateTemplateValue }) {
  const accent = value.accent;
  return (
    <div
      aria-label="Certificate preview"
      role="img"
      className={cn(
        "relative mx-auto aspect-[842/595] w-full max-w-xl overflow-hidden rounded-panel border bg-white text-ink shadow-lift",
        value.layout === "classic" && "border-[3px] p-3",
        value.layout === "modern" && "border-0 pl-5",
        value.layout === "minimal" && "border p-3"
      )}
      style={{ borderColor: value.layout === "classic" ? "#171b29" : "#d9d5cc" }}
    >
      {value.layout === "modern" && <span className="absolute inset-y-0 left-0 w-2" style={{ background: accent }} />}
      {value.layout === "classic" && <span className="absolute inset-1.5 rounded-[2px] border-2" style={{ borderColor: accent }} />}
      <div className={cn("relative flex h-full flex-col px-6 py-5 sm:px-8", value.layout === "modern" && "pl-8")}>
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-xl font-semibold" style={{ color: accent }}>Z</span>
          <span className="font-display text-xl font-semibold">irah</span>
        </div>
        <p className="text-[8px] font-semibold tracking-[0.3em] text-muted">A C A D E M Y</p>

        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="font-display text-base leading-tight sm:text-xl">{value.heading.toUpperCase()}</p>
          <span className="mt-1.5 h-[3px] w-16" style={{ background: accent }} />
          <p className="mt-4 text-[10px] text-muted">{value.presentation}</p>
          <p className="mt-1 text-lg font-semibold sm:text-2xl">{SAMPLE.student}</p>
          <span className="mt-1.5 h-px w-2/3 bg-ink/30" />
          <p className="mt-1.5 text-[9px] text-muted">{value.completion}</p>
          <p className="text-sm font-semibold sm:text-base">{SAMPLE.course}</p>
        </div>

        <div className="flex items-end justify-between gap-3 text-[8px] text-muted">
          <div className="min-w-0">
            <span className="mb-1 block h-px w-24 bg-ink/40" />
            <p className="truncate text-[9px] text-ink">{SAMPLE.issuer}</p>
            <p className="truncate">{value.signatureLabel}</p>
          </div>
          {value.showSeal && (
            <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-full border-2 text-center" style={{ borderColor: accent, color: accent }}>
              <span className="text-[7px] font-bold tracking-wide">ZIRAH</span>
              <span className="text-[5px]">VERIFIED</span>
            </div>
          )}
          <div className="min-w-0 text-right">
            <span className="mb-1 block h-px w-24 bg-ink/40" />
            <p className="truncate">ID: {SAMPLE.id}</p>
            <p className="truncate">Issued {SAMPLE.date}</p>
          </div>
        </div>
        <p className="mt-2 text-center text-[7px] tracking-[0.2em] text-muted">{value.footerNote.toUpperCase()}</p>
      </div>
    </div>
  );
}

function Field({
  label,
  name,
  value,
  maxLength,
  onChange,
}: {
  label: string;
  name: keyof CertificateTemplateValue;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-2 text-sm font-medium text-ink">
        {label}
        <span className={cn("text-xs", value.length > maxLength * 0.9 ? "text-amber-700" : "text-muted")}>
          {value.length}/{maxLength}
        </span>
      </span>
      <input
        type="text"
        name={name}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-control border border-line bg-white px-3 text-sm text-ink outline-none transition-colors focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
      />
    </label>
  );
}

export function CertificateTemplateEditor({ initial }: { initial: CertificateTemplateValue }) {
  const toast = useToast();
  const [value, setValue] = useState<CertificateTemplateValue>(initial);
  const [saved, setSaved] = useState<CertificateTemplateValue>(initial);
  const [saving, setSaving] = useState(false);

  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  const invalid =
    value.heading.trim().length < 4 ||
    value.presentation.trim().length < 4 ||
    value.completion.trim().length < 4 ||
    value.signatureLabel.trim().length < 3 ||
    !/^#[0-9a-fA-F]{6}$/.test(value.accent);

  const update = <K extends keyof CertificateTemplateValue>(key: K, next: CertificateTemplateValue[K]) =>
    setValue((current) => ({ ...current, [key]: next }));

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings/certificate_template", {
        method: "PUT",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ value }),
      });
      if (!response.ok) {
        const body: { error?: { message?: string } } = await response.json().catch(() => ({}));
        toast.push({ tone: "error", title: "Template not saved", description: body.error?.message ?? "The server refused the change. Try again." });
        return;
      }
      setSaved(value);
      toast.push({ tone: "success", title: "Certificate template saved", description: "Every certificate issued from now uses this design." });
    } catch {
      toast.push({ tone: "error", title: "Template not saved", description: "Network error — nothing was changed." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="flex flex-col gap-5 rounded-panel border border-line bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">Layout</span>
          <div role="radiogroup" aria-label="Certificate layout" className="grid gap-2 sm:grid-cols-3">
            {LAYOUTS.map((layout) => {
              const active = value.layout === layout.id;
              return (
                <button
                  key={layout.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => update("layout", layout.id)}
                  className={cn(
                    "flex min-h-11 flex-col items-start gap-0.5 rounded-control border px-3 py-2 text-left transition-colors",
                    active ? "border-accent bg-accent-soft text-ink" : "border-line text-ink-700 hover:border-ink-300"
                  )}
                >
                  <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold">
                    {layout.label}
                    {active && <Check className="size-4 text-accent" aria-hidden />}
                  </span>
                  <span className="text-xs text-muted">{layout.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Field label="Heading" name="heading" value={value.heading} maxLength={LIMITS.heading} onChange={(next) => update("heading", next)} />
        <Field label="Presentation line" name="presentation" value={value.presentation} maxLength={LIMITS.presentation} onChange={(next) => update("presentation", next)} />
        <Field label="Completion line" name="completion" value={value.completion} maxLength={LIMITS.completion} onChange={(next) => update("completion", next)} />
        <Field label="Signature label" name="signatureLabel" value={value.signatureLabel} maxLength={LIMITS.signatureLabel} onChange={(next) => update("signatureLabel", next)} />
        <Field label="Footer note" name="footerNote" value={value.footerNote} maxLength={LIMITS.footerNote} onChange={(next) => update("footerNote", next)} />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">Accent colour</span>
            <span className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Accent colour picker"
                value={value.accent}
                onChange={(event) => update("accent", event.target.value)}
                className="size-10 cursor-pointer rounded-control border border-line bg-white p-1"
              />
              <input
                type="text"
                value={value.accent}
                onChange={(event) => update("accent", event.target.value)}
                aria-invalid={!/^#[0-9a-fA-F]{6}$/.test(value.accent)}
                className="h-10 w-28 rounded-control border border-line px-3 font-mono text-sm uppercase"
              />
            </span>
          </label>
          <label className="flex min-h-11 items-center gap-3 self-end rounded-control border border-line px-3 py-2">
            <input
              type="checkbox"
              checked={value.showSeal}
              onChange={(event) => update("showSeal", event.target.checked)}
              className="size-4 accent-[var(--z-accent)]"
            />
            <span className="text-sm text-ink">Show verification seal</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button type="button" onClick={save} disabled={saving || !dirty || invalid} loading={saving}>
            <ShieldCheck className="size-4" aria-hidden /> {saving ? "Saving" : "Save template"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setValue(saved)} disabled={!dirty || saving}>
            Discard changes
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setValue({
                heading: "Certificate of completion",
                presentation: "This certificate is proudly presented to",
                completion: "for successfully completing",
                signatureLabel: "Mentor / Authorized Signatory",
                footerNote: "Mastery. Originality. Belonging.",
                accent: "#1f6f5c",
                layout: "classic",
                showSeal: true,
              });
            }}
            disabled={saving}
          >
            <RotateCcw className="size-4" aria-hidden /> Restore default
          </Button>
          <p className="w-full text-xs text-muted" role="status">
            {invalid ? "Fix the highlighted fields before saving." : dirty ? "Unsaved changes — the preview shows what will be issued." : "Saved. This is what new certificates look like."}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm text-muted">
          <Award className="size-4" aria-hidden /> Live preview — sample student data
        </div>
        <Preview value={value} />
        <p className="text-xs text-muted">
          The PDF issued to a student is drawn from these fields. Certificate IDs and dates are filled per student; nothing else changes.
        </p>
      </div>
    </div>
  );
}
