"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, ButtonLink, Field, FormMessage, Input } from "@/components/ui";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordChecklist } from "@/components/auth/password-checklist";
import { FormError, mergedErrors } from "@/components/auth/form-helpers";
import { apiFetch } from "@/lib/client/api";
import { assessPassword, isEmail, PASSWORD_RULES } from "@/lib/client/password";
import { useSubmit } from "@/lib/client/use-submit";

/** Creates the first Super Administrator (`POST /api/auth/setup`). Refused with 409 once one exists. */
export function SetupForm() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const strength = assessPassword(form.password, form.email);

  const { pending, error, submit } = useSubmit(
    () =>
      apiFetch("/api/auth/setup", {
        method: "POST",
        body: { email: form.email.trim(), password: form.password, firstName: form.firstName.trim(), lastName: form.lastName.trim() },
      }),
    {
      onSuccess: () => {
        router.replace("/admin");
        router.refresh();
      },
    }
  );
  const errors = mergedErrors(clientErrors, error);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.firstName.trim()) nextErrors.firstName = "Enter your first name.";
    if (!form.lastName.trim()) nextErrors.lastName = "Enter your last name.";
    if (!form.email.trim()) nextErrors.email = "Enter your email address.";
    else if (!isEmail(form.email)) nextErrors.email = "Enter a valid email address.";
    if (!strength.ok) nextErrors.password = "Your password does not meet all the rules yet.";
    setClientErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await submit();
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {error?.status === 409 && (
        <FormMessage type="error">
          {error.message}{" "}
          <ButtonLink href="/login" variant="ghost" size="sm" className="-my-1">
            Sign in instead
          </ButtonLink>
        </FormMessage>
      )}
      {error?.status !== 409 && <FormError error={error} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="First name" required htmlFor="setup-first-name" error={errors.firstName}>
          {({ describedBy }) => (
            <Input
              id="setup-first-name"
              name="firstName"
              autoComplete="given-name"
              value={form.firstName}
              onChange={set("firstName")}
              invalid={!!errors.firstName}
              aria-describedby={describedBy}
              maxLength={80}
              disabled={pending}
            />
          )}
        </Field>
        <Field label="Last name" required htmlFor="setup-last-name" error={errors.lastName}>
          {({ describedBy }) => (
            <Input
              id="setup-last-name"
              name="lastName"
              autoComplete="family-name"
              value={form.lastName}
              onChange={set("lastName")}
              invalid={!!errors.lastName}
              aria-describedby={describedBy}
              maxLength={80}
              disabled={pending}
            />
          )}
        </Field>
      </div>

      <Field label="Email" required htmlFor="setup-email" error={errors.email} hint="Used to sign in to the admin dashboard.">
        {({ describedBy }) => (
          <Input
            id="setup-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={set("email")}
            invalid={!!errors.email}
            aria-describedby={describedBy}
            maxLength={254}
            disabled={pending}
          />
        )}
      </Field>

      <Field label="Password" required htmlFor="setup-password" error={errors.password}>
        {({ id, describedBy }) => (
          <>
            <PasswordInput
              id={id}
              name="password"
              autoComplete="new-password"
              value={form.password}
              onChange={set("password")}
              invalid={!!errors.password}
              aria-describedby={`${describedBy ?? ""} ${id}-rules`}
              maxLength={200}
              disabled={pending}
            />
            <PasswordChecklist
              id={`${id}-rules`}
              rules={PASSWORD_RULES}
              failedKeys={strength.failed.map((rule) => rule.key)}
              visible={form.password.length > 0}
              className="mt-3"
            />
          </>
        )}
      </Field>

      <Button type="submit" size="lg" loading={pending} loadingText="Creating account" className="mt-2 w-full">
        Create administrator account
      </Button>
    </form>
  );
}
