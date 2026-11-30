"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { DIVISIONS } from "./format";

type FieldName = "name" | "email" | "phone" | "subject" | "message" | "divisionInterest";
type FieldErrors = Partial<Record<FieldName, string>>;

const FIELD_NAMES: readonly FieldName[] = ["name", "email", "phone", "subject", "message", "divisionInterest"];
const isFieldName = (value: string): value is FieldName => (FIELD_NAMES as readonly string[]).includes(value);

interface InquiryPayload {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  divisionInterest?: "NATIONAL" | "INTERNATIONAL";
}

/** Basic client-side check; the API validates everything again on the server. */
function validate(values: InquiryPayload): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.name.trim()) errors.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (values.phone && !/^[+\d][\d\s()-]{5,31}$/.test(values.phone.trim()))
    errors.phone = "Enter a valid phone number, or leave it empty.";
  if (values.subject.trim().length < 2) errors.subject = "Enter a subject.";
  if (values.message.trim().length < 10) errors.message = "Message must be at least 10 characters.";
  return errors;
}

export function InquiryForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const values: InquiryPayload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim().toLowerCase(),
      phone: String(data.get("phone") ?? "").trim() || undefined,
      subject: String(data.get("subject") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
    };
    const divisionInterest = data.get("divisionInterest");
    if (divisionInterest === "NATIONAL" || divisionInterest === "INTERNATIONAL") {
      values.divisionInterest = divisionInterest;
    }

    const found = validate(values);
    setErrors(found);
    setNotice(null);
    if (Object.keys(found).length > 0) return;

    setStatus("sending");
    try {
      const response = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await response.json().catch(() => null)) as
        | { error?: { code?: string; message?: string; details?: { path: string; message: string }[] } }
        | null;

      if (response.ok) {
        form.reset();
        setStatus("success");
        return;
      }

      setStatus("error");
      if (response.status === 422 && body?.error?.details?.length) {
        setErrors(
          Object.fromEntries(
            body.error.details
              .filter((detail): detail is { path: FieldName; message: string } => isFieldName(detail.path))
              .map((detail) => [detail.path, detail.message]),
          ),
        );
        setNotice(body.error.message || "Check the highlighted fields.");
      } else if (response.status === 429) {
        setNotice("Too many messages were sent from this network. Please try again in a little while.");
      } else {
        setNotice(body?.error?.message || "Your message could not be sent. Please try again.");
      }
    } catch {
      setStatus("error");
      setNotice("Your message could not be sent. Check your connection and try again.");
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-describedby="inquiry-status">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="inquiry-name" required error={errors.name}>
          {({ describedBy }) => (
            <Input
              id="inquiry-name"
              name="name"
              autoComplete="name"
              maxLength={120}
              required
              aria-describedby={describedBy}
              invalid={!!errors.name}
            />
          )}
        </Field>
        <Field label="Email" htmlFor="inquiry-email" required error={errors.email}>
          {({ describedBy }) => (
            <Input
              id="inquiry-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              aria-describedby={describedBy}
              invalid={!!errors.email}
            />
          )}
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field
          label="Phone"
          htmlFor="inquiry-phone"
          hint="Optional. The team replies by email, so this is not needed."
          error={errors.phone}
        >
          {({ describedBy }) => (
            <Input
              id="inquiry-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={32}
              aria-describedby={describedBy}
              invalid={!!errors.phone}
            />
          )}
        </Field>
        <Field label="Division of interest" htmlFor="inquiry-division" hint="Optional. Choose if your question is about one division.">
          {({ describedBy }) => (
            <Select id="inquiry-division" name="divisionInterest" defaultValue="" aria-describedby={describedBy}>
              <option value="">No preference</option>
              {DIVISIONS.map((division) => (
                <option key={division.value} value={division.value}>
                  {division.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <Field label="Subject" htmlFor="inquiry-subject" required error={errors.subject} className="mt-4">
        {({ describedBy }) => (
          <Input
            id="inquiry-subject"
            name="subject"
            maxLength={200}
            required
            aria-describedby={describedBy}
            invalid={!!errors.subject}
          />
        )}
      </Field>

      <Field
        label="Message"
        htmlFor="inquiry-message"
        required
        hint="At least 10 characters. Please do not include passwords or payment details."
        error={errors.message}
        className="mt-4"
      >
        {({ describedBy }) => (
          <Textarea
            id="inquiry-message"
            name="message"
            rows={6}
            maxLength={5000}
            required
            aria-describedby={describedBy}
            invalid={!!errors.message}
          />
        )}
      </Field>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" loading={status === "sending"} loadingText="Sending" leftIcon={<Send />}>
          Send message
        </Button>
        <p className="text-sm text-muted">The team replies by email.</p>
      </div>

      <div id="inquiry-status" className="mt-4">
        {status === "success" ? (
          <FormMessage type="success">Thank you. Your message has been received and the team will reply by email.</FormMessage>
        ) : status === "error" && notice ? (
          <FormMessage type="error">{notice}</FormMessage>
        ) : null}
      </div>
    </form>
  );
}
