"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleCheck, Loader2, Save, Upload } from "lucide-react";
import { Alert, Button, ButtonLink, Checkbox, Field, Input, Select, Textarea, cn } from "@/components/ui";
import { PaymentAccountsPanel } from "@/components/public/payment-accounts-panel";
import { accountsForDivision, type PaymentAccount } from "@/lib/validation/payment-accounts";

/**
 * Who it is for: a prospective student on a phone, deciding whether ZIRAH is worth four minutes.
 * One job: reach "submitted" without losing a word they typed. The rail on the left states where
 * they are and the save stamp proves the draft is safe; nothing else competes with the form.
 */

export type WizardCourse = { id: string; title: string; divisionCode: string; level: string };
export type WizardDraft = {
  token: string;
  reference: string;
  currentStep: number;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  divisionCode?: string | null;
  courseId?: string | null;
  education?: string | null;
  motivation?: string | null;
  availability?: string | null;
  city?: string | null;
  dateOfBirth?: string | null;
  preferredTiming?: string | null;
  guardianName?: string | null;
  guardianPhone?: string | null;
  heardAbout?: string | null;
  identityNumber?: string | null;
  documents?: { id: string; kind: string; fileName: string; sizeBytes: number }[];
};

const STEPS = [
  { id: 1, title: "About you", blurb: "Name and how we can reach you." },
  { id: 2, title: "Your course", blurb: "Pick the programme you want to join." },
  { id: 3, title: "Background", blurb: "Education, motivation and study time." },
  { id: 4, title: "Review", blurb: "Check it once, then submit." },
] as const;

const DIVISIONS = [
  { value: "NATIONAL", label: "National" },
  { value: "INTERNATIONAL", label: "International" },
] as const;

const LEVEL_LABEL: Record<string, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  PROFESSIONAL: "Professional",
};

const STORAGE_KEY = "zirah.apply.draft";

function sessionKey(): string {
  if (typeof window === "undefined") return "";
  const existing = window.localStorage.getItem("zirah.apply.sk");
  if (existing) return existing;
  const fresh = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  window.localStorage.setItem("zirah.apply.sk", fresh);
  return fresh;
}

type Form = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  divisionCode: string;
  courseId: string;
  education: string;
  motivation: string;
  availability: string;
  city: string;
  dateOfBirth: string;
  preferredTiming: string;
  guardianName: string;
  guardianPhone: string;
  heardAbout: string;
  identityNumber: string;
  consent: boolean;
};

type Errors = Partial<Record<keyof Form, string>>;

function validateStep(step: number, form: Form): Errors {
  const errors: Errors = {};
  if (step === 1) {
    if (form.firstName.trim().length < 2) errors.firstName = "Enter your first name.";
    if (form.lastName.trim().length < 2) errors.lastName = "Enter your last name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) errors.email = "Enter a valid email address.";
    if (form.city.trim().length < 2) errors.city = "Which city are you in?";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.dateOfBirth)) errors.dateOfBirth = "Choose your date of birth.";
    if (!form.divisionCode) errors.divisionCode = "Choose the division you are applying to.";
  }
  if (step === 2 && !form.courseId) errors.courseId = "Choose a course to continue.";
  if (step === 3) {
    if (form.education.trim().length < 10) errors.education = "Tell us about your education in at least 10 characters.";
    if (form.motivation.trim().length < 40) errors.motivation = "Write at least 40 characters — the team reads this.";
    if (form.availability.trim().length < 2) errors.availability = "Tell us when you can study.";
  }
  if (step === 4 && !form.consent) errors.consent = "Please accept the privacy notice to submit.";
  return errors;
}

async function postJson<T>(url: string, body: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json", "x-requested-with": "zirah" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.error?.message ?? "Something went wrong. Please try again.";
    throw new Error(message);
  }
  return data as T;
}

export function ApplyWizard({
  courses,
  initial,
  paymentAccounts = [],
}: {
  courses: WizardCourse[];
  initial?: WizardDraft;
  paymentAccounts?: PaymentAccount[];
}) {
  const [form, setForm] = useState<Form>({
    firstName: initial?.firstName ?? "",
    lastName: initial?.lastName ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    divisionCode: initial?.divisionCode ?? "",
    courseId: initial?.courseId ?? "",
    education: initial?.education ?? "",
    motivation: initial?.motivation ?? "",
    availability: initial?.availability ?? "",
    city: initial?.city ?? "",
    dateOfBirth: initial?.dateOfBirth ?? "",
    preferredTiming: initial?.preferredTiming ?? "",
    guardianName: initial?.guardianName ?? "",
    guardianPhone: initial?.guardianPhone ?? "",
    heardAbout: initial?.heardAbout ?? "",
    identityNumber: initial?.identityNumber ?? "",
    consent: false,
  });
  const [step, setStep] = useState(Math.min(Math.max(initial?.currentStep ?? 1, 1), 4));
  const [errors, setErrors] = useState<Errors>({});
  const [draft, setDraft] = useState<{ token: string; reference: string } | null>(
    initial ? { token: initial.token, reference: initial.reference } : null,
  );
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<NonNullable<WizardDraft["documents"]>>(initial?.documents ?? []);
  const [uploading, setUploading] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  /** Uploads straight to the draft's own token: no account, no session. */
  async function uploadAttachment(file: File) {
    if (!draft) return;
    setAttachmentError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("kind", file.type.startsWith("image/") && attachments.every((d) => d.kind !== "PHOTO") ? "PHOTO" : "DOCUMENT");
      const res = await fetch(`/api/public/applications/${draft.token}/documents`, { method: "POST", body });
      const json = (await res.json()) as { data?: { id: string; kind: string; fileName: string; sizeBytes: number }; error?: { message?: string } };
      if (!res.ok || !json.data) throw new Error(json.error?.message ?? "That file could not be uploaded.");
      const saved = json.data;
      setAttachments((list) => [...list.filter((d) => !(saved.kind === "PHOTO" && d.kind === "PHOTO")), saved]);
    } catch (error) {
      setAttachmentError(error instanceof Error ? error.message : "That file could not be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  async function removeAttachment(id: string) {
    if (!draft) return;
    setAttachmentError(null);
    try {
      const res = await fetch(`/api/public/applications/${draft.token}/documents/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("That attachment could not be removed.");
      setAttachments((list) => list.filter((d) => d.id !== id));
    } catch (error) {
      setAttachmentError(error instanceof Error ? error.message : "That attachment could not be removed.");
    }
  }

  const set = useCallback(<K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }, []);

  // A returning visitor on the same phone gets the draft back without the emailed link.
  useEffect(() => {
    if (initial) return;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const stored = JSON.parse(raw) as { token: string; reference: string; form: Form };
      if (!stored.token) return;
      setDraft((d) => d ?? { token: stored.token, reference: stored.reference });
      setForm((f) => ({ ...f, ...stored.form, consent: false }));
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, [initial]);

  useEffect(() => {
    if (!draft) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...draft, form }));
  }, [draft, form]);

  const divisionCourses = useMemo(
    () => (form.divisionCode ? courses.filter((c) => c.divisionCode === form.divisionCode) : courses),
    [courses, form.divisionCode],
  );

  /** Creates the draft on the first "continue" or saves the current step on any later one. */
  async function persist(nextStep: number): Promise<boolean> {
    setSaving(true);
    setFailure(null);
    try {
      if (!draft) {
        const created = await postJson<{ reference: string; token: string }>("/api/public/applications", {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          divisionCode: form.divisionCode,
          sessionKey: sessionKey(),
        });
        setDraft(created);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...created, form }));
        setSavedAt(new Date());
        return true;
      }
      await postJson(`/api/public/applications/${draft.token}`, {
        step: nextStep,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim() || null,
        divisionCode: form.divisionCode || undefined,
        courseId: form.courseId || null,
        education: form.education || null,
        motivation: form.motivation || null,
        availability: form.availability || null,
        city: form.city || null,
        dateOfBirth: form.dateOfBirth || null,
        preferredTiming: form.preferredTiming || null,
        guardianName: form.guardianName || null,
        guardianPhone: form.guardianPhone || null,
        heardAbout: form.heardAbout || null,
        identityNumber: form.identityNumber || null,
        sessionKey: sessionKey(),
      }, "PATCH");
      setSavedAt(new Date());
      return true;
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Could not save your progress.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function goTo(next: number) {
    const found = validateStep(step, form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const ok = await persist(next);
    if (!ok) return;
    setStep(next);
    topRef.current?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    const found = validateStep(4, form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!draft) return;
    setSubmitting(true);
    setFailure(null);
    try {
      const result = await postJson<{ reference: string }>(`/api/public/applications/${draft.token}`, {
        courseId: form.courseId,
        education: form.education,
        motivation: form.motivation,
        availability: form.availability,
        city: form.city,
        dateOfBirth: form.dateOfBirth,
        preferredTiming: form.preferredTiming || undefined,
        guardianName: form.guardianName || undefined,
        guardianPhone: form.guardianPhone || undefined,
        heardAbout: form.heardAbout || undefined,
        identityNumber: form.identityNumber || undefined,
        consent: true,
        sessionKey: sessionKey(),
      });
      window.localStorage.removeItem(STORAGE_KEY);
      setSubmitted(result.reference);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Could not submit your application.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="desk-hero rounded-2xl p-8 lg:p-12">
        <p className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
          <CircleCheck className="size-4" aria-hidden /> Application received
        </p>
        <h1 className="mt-5 max-w-xl font-display text-3xl leading-tight text-text lg:text-4xl">
          Thank you, {form.firstName.trim()}. We have your application.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
          Reference <strong className="font-mono text-text">{submitted}</strong>. We emailed this reference and a private
          link to <strong className="text-text">{form.email.trim()}</strong> — keep it, it reopens your application on any device.
          A mentor team reviews within three working days.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/apply/status" variant="accent" size="lg">Track your application</ButtonLink>
          <ButtonLink href="/courses" variant="secondary" size="lg">Browse other courses</ButtonLink>
        </div>
      </div>
    );
  }

  const progress = ((step - 1) / (STEPS.length - 1)) * 100;

  return (
    <div ref={topRef} tabIndex={-1} className="outline-none">
      <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12">
        <aside aria-label="Application progress" className="lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.14em] text-subtle">
            <span>Step {step} of {STEPS.length}</span>
            <span className="inline-flex items-center gap-1.5 normal-case tracking-normal text-subtle">
              {saving ? (
                <><Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving…</>
              ) : savedAt ? (
                <><Save className="size-3.5" aria-hidden /> Saved {savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</>
              ) : null}
            </span>
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-border" role="presentation">
            <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
          <ol className="mt-6 hidden space-y-1 lg:block">
            {STEPS.map((s) => {
              const state = s.id < step ? "done" : s.id === step ? "current" : "todo";
              return (
                <li key={s.id} aria-current={state === "current" ? "step" : undefined}>
                  <div className={cn("flex items-start gap-3 rounded-lg px-3 py-2.5", state === "current" && "bg-surface")}>
                    <span
                      className={cn(
                        "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                        state === "done" && "bg-accent text-accent-fg",
                        state === "current" && "border border-accent text-accent",
                        state === "todo" && "border border-border text-subtle",
                      )}
                      aria-hidden
                    >
                      {state === "done" ? <Check className="size-3.5" /> : s.id}
                    </span>
                    <span>
                      <span className={cn("block text-sm font-medium", state === "todo" ? "text-subtle" : "text-text")}>{s.title}</span>
                      {state === "current" ? <span className="mt-0.5 block text-xs leading-relaxed text-muted">{s.blurb}</span> : null}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
          {draft ? (
            <p className="mt-6 hidden rounded-lg border border-border bg-surface px-3 py-2.5 text-xs leading-relaxed text-muted lg:block">
              Reference <strong className="font-mono text-text">{draft.reference}</strong>. Your progress is saved — you can
              close this page and return from the link we emailed you.
            </p>
          ) : null}
        </aside>

        <div className="desk-sheet rounded-2xl border border-border bg-surface p-6 sm:p-8 lg:p-10">
          {failure ? <Alert variant="danger" title="We could not save that" className="mb-6">{failure}</Alert> : null}

          {step === 1 ? (
            <div className="space-y-5">
              <h2 className="font-display text-2xl text-text">First, the basics</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="First name" required error={errors.firstName}>
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} autoComplete="given-name" value={form.firstName} onChange={(e) => set("firstName", e.target.value)} />}
                </Field>
                <Field label="Last name" required error={errors.lastName}>
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} autoComplete="family-name" value={form.lastName} onChange={(e) => set("lastName", e.target.value)} />}
                </Field>
              </div>
              <Field label="Email" hint="We send your reference and resume link here." required error={errors.email}>
                {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} />}
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Phone" hint="Optional, for urgent updates.">
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
                </Field>
                <Field label="Division" required error={errors.divisionCode}>
                  {(ctx) => (
                    <Select id={ctx.id} aria-describedby={ctx.describedBy} value={form.divisionCode} onChange={(e) => { set("divisionCode", e.target.value); set("courseId", ""); }}>
                      <option value="">Choose a division</option>
                      {DIVISIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                    </Select>
                  )}
                </Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="City" required error={errors.city}>
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} autoComplete="address-level2" value={form.city} onChange={(e) => set("city", e.target.value)} />}
                </Field>
                <Field label="Date of birth" required error={errors.dateOfBirth}>
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} type="date" max="2013-12-31" value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} />}
                </Field>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-5">
              <h2 className="font-display text-2xl text-text">Which programme?</h2>
              <p className="text-sm leading-relaxed text-muted">
                {divisionCourses.length} {divisionCourses.length === 1 ? "course is" : "courses are"} open in the{" "}
                {DIVISIONS.find((d) => d.value === form.divisionCode)?.label ?? ""} division.
              </p>
              <fieldset className="space-y-2.5">
                <legend className="sr-only">Course</legend>
                {divisionCourses.map((course) => {
                  const selected = form.courseId === course.id;
                  return (
                    <label
                      key={course.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                        selected ? "border-accent bg-accent-soft/60" : "border-border hover:border-accent/50",
                        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
                      )}
                    >
                      <input
                        type="radio"
                        name="course"
                        className="mt-1 size-4 accent-[var(--accent)]"
                        checked={selected}
                        onChange={() => set("courseId", course.id)}
                      />
                      <span>
                        <span className="block text-sm font-medium text-text">{course.title}</span>
                        <span className="mt-0.5 block text-xs text-subtle">{LEVEL_LABEL[course.level] ?? course.level}</span>
                      </span>
                    </label>
                  );
                })}
                {divisionCourses.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted">
                    No courses are open in this division right now. Go back and choose the other division, or <Link href="/contact" className="text-accent underline-offset-4 hover:underline">talk to the team</Link>.
                  </p>
                ) : null}
              </fieldset>
              {errors.courseId ? <p className="text-sm text-danger-600" role="alert">{errors.courseId}</p> : null}
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-5">
              <h2 className="font-display text-2xl text-text">A little background</h2>
              <Field label="Education" hint="School, degree or the training you have finished." required error={errors.education}>
                {(ctx) => <Textarea id={ctx.id} aria-describedby={ctx.describedBy} rows={3} value={form.education} onChange={(e) => set("education", e.target.value)} />}
              </Field>
              <Field label="Why this course?" hint="Two or three sentences. This is what the mentor team reads first." required error={errors.motivation}>
                {(ctx) => (
                  <div>
                    <Textarea id={ctx.id} aria-describedby={ctx.describedBy} rows={5} value={form.motivation} onChange={(e) => set("motivation", e.target.value)} />
                    <p className="mt-1.5 text-right text-xs tabular-nums text-subtle">{form.motivation.trim().length} / 40 minimum</p>
                  </div>
                )}
              </Field>
              <Field label="When can you study?" hint="For example: weekday evenings, 6–9pm." required error={errors.availability}>
                {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} value={form.availability} onChange={(e) => set("availability", e.target.value)} />}
              </Field>
              <Field label="Preferred batch timing" hint="Optional. Mornings, evenings or weekends, if you have a preference.">
                {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} value={form.preferredTiming} onChange={(e) => set("preferredTiming", e.target.value)} />}
              </Field>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-5">
              <h2 className="font-display text-2xl text-text">One last look</h2>
              <dl className="divide-y divide-border rounded-xl border border-border">
                {[
                  ["Name", `${form.firstName} ${form.lastName}`.trim()],
                  ["Email", form.email],
                  ["Phone", form.phone || "—"],
                  ["Division", DIVISIONS.find((d) => d.value === form.divisionCode)?.label ?? "—"],
                  ["Course", courses.find((c) => c.id === form.courseId)?.title ?? "—"],
                  ["Availability", form.availability],
                  ["Preferred timing", form.preferredTiming || "—"],
                  ["Guardian", form.guardianName ? `${form.guardianName}${form.guardianPhone ? ` · ${form.guardianPhone}` : ""}` : "—"],
                  ["Heard about us", form.heardAbout || "—"],
                ].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 px-4 py-3 text-sm">
                    <dt className="text-subtle">{label}</dt>
                    <dd className="break-words text-text">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Guardian name" hint="Optional. A parent or sponsor we can reach.">
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} value={form.guardianName} onChange={(e) => set("guardianName", e.target.value)} />}
                </Field>
                <Field label="Guardian phone" hint="Optional.">
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} type="tel" inputMode="tel" value={form.guardianPhone} onChange={(e) => set("guardianPhone", e.target.value)} />}
                </Field>
                <Field label="How did you hear about us?" hint="Optional: social media, a friend, a mentor.">
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} value={form.heardAbout} onChange={(e) => set("heardAbout", e.target.value)} />}
                </Field>
                <Field label="ID number" hint="Optional. CNIC or passport, if you have one to hand.">
                  {(ctx) => <Input id={ctx.id} aria-describedby={ctx.describedBy} value={form.identityNumber} onChange={(e) => set("identityNumber", e.target.value)} />}
                </Field>
              </div>

              <div className="rounded-xl border border-border p-4">
                <p className="text-sm font-medium text-text">Photo and documents</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Optional. A photo, your last result card or a certificate — PDF, JPG, PNG or WebP, up to 5 MB each.
                </p>
                {draft ? (
                  <div className="mt-3 space-y-2">
                    {attachments.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                        <span className="min-w-0 break-words text-text">
                          <span className="mr-2 rounded-full bg-mist px-2 py-0.5 text-xs font-semibold uppercase text-muted">{doc.kind === "PHOTO" ? "Photo" : "Doc"}</span>
                          {doc.fileName}
                        </span>
                        <Button type="button" variant="ghost" size="sm" onClick={() => void removeAttachment(doc.id)} disabled={uploading}>
                          Remove
                        </Button>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text hover:border-accent/60", uploading && "opacity-60")}>
                        <Upload className="size-4" aria-hidden />
                        {uploading ? "Uploading…" : "Add a file"}
                        <input
                          type="file"
                          className="sr-only"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          disabled={uploading}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void uploadAttachment(file);
                          }}
                        />
                      </label>
                      <span className="text-xs text-subtle">{uploading ? "Please wait…" : "Six files at most."}</span>
                    </div>
                    {attachmentError ? <p className="text-sm text-danger-600" role="alert">{attachmentError}</p> : null}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-subtle">Files unlock once you start the application — your first “Continue” creates it.</p>
                )}
              </div>
              <div className="rounded-xl bg-mist p-4 text-sm leading-relaxed text-muted">
                <p className="font-medium text-text">Why we ask</p>
                Your details are used only to review this application and contact you about admission.
              </div>
              {accountsForDivision(paymentAccounts, form.divisionCode).length > 0 ? (
                <PaymentAccountsPanel
                  accounts={accountsForDivision(paymentAccounts, form.divisionCode)}
                  title="If you are offered a place"
                  intro="The fee is paid after an offer, and only into these accounts. Nothing is due now."
                />
              ) : null}
              <div>
                <Checkbox
                  checked={form.consent}
                  onChange={(e) => set("consent", e.target.checked)}
                  label="I accept the privacy notice and confirm these details are accurate."
                  aria-invalid={errors.consent ? true : undefined}
                />
                {errors.consent ? <p className="mt-2 text-sm text-danger-600" role="alert">{errors.consent}</p> : null}
              </div>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
            <Button
              type="button"
              variant="ghost"
              onClick={() => { setStep((s) => Math.max(1, s - 1)); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              disabled={step === 1 || saving || submitting}
              leftIcon={<ArrowLeft className="size-4" aria-hidden />}
            >
              Back
            </Button>
            {step < 4 ? (
              <Button type="button" variant="accent" size="lg" onClick={() => goTo(step + 1)} disabled={saving} rightIcon={<ArrowRight className="size-4" aria-hidden />}>
                {saving ? "Saving…" : draft ? "Save and continue" : "Start application"}
              </Button>
            ) : (
              <Button type="button" variant="accent" size="lg" onClick={submit} disabled={submitting} leftIcon={submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : undefined}>
                {submitting ? "Submitting…" : "Submit application"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
