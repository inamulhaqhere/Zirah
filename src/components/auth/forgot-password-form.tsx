"use client";

import { useState, type FormEvent } from "react";
import { Button, ButtonLink, Field, FormMessage, Input } from "@/components/ui";
import { FormError, mergedErrors } from "@/components/auth/form-helpers";
import { apiFetch } from "@/lib/client/api";
import { isEmail } from "@/lib/client/password";
import { useSubmit } from "@/lib/client/use-submit";

/**
 * `POST /api/auth/forgot` always answers 202, whether or not the email is registered,
 * so the confirmation never reveals whether an account exists.
 */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const { pending, status, error, submit } = useSubmit(() => apiFetch("/api/auth/forgot", { method: "POST", body: { email: email.trim() } }));
  const errors = mergedErrors(clientErrors, error);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = "Enter your email address.";
    else if (!isEmail(email)) nextErrors.email = "Enter a valid email address.";
    setClientErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await submit();
  };

  if (status === "success") {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage type="success">If an account exists for {email.trim()}, a reset link is on its way.</FormMessage>
        <p className="text-sm leading-relaxed text-muted">
          The link expires in 30 minutes and can be used once. If the email does not arrive, check your spam folder.
        </p>
        <ButtonLink href="/login" variant="secondary" size="lg" className="w-full">
          Back to sign in
        </ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="Email" required htmlFor="forgot-email" error={errors.email} hint="We send a reset link to your account address.">
        {({ describedBy }) => (
          <Input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={!!errors.email}
            aria-describedby={describedBy}
            maxLength={254}
            disabled={pending}
          />
        )}
      </Field>
      <FormError error={error} />
      <Button type="submit" size="lg" loading={pending} loadingText="Sending" className="mt-2 w-full">
        Send reset link
      </Button>
    </form>
  );
}
