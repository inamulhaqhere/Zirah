"use client";

import { useState, type FormEvent } from "react";
import { Button, ButtonLink, Field, FormMessage } from "@/components/ui";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordChecklist } from "@/components/auth/password-checklist";
import { FormError, mergedErrors } from "@/components/auth/form-helpers";
import { apiFetch } from "@/lib/client/api";
import { assessPassword, PASSWORD_RULES } from "@/lib/client/password";
import { useSubmit } from "@/lib/client/use-submit";

/** Sets a new password with the single-use link from the reset email (`POST /api/auth/reset`). */
export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const { pending, status, error, submit } = useSubmit(() => apiFetch("/api/auth/reset", { method: "POST", body: { token, password } }));
  const errors = mergedErrors(clientErrors, error);
  const strength = assessPassword(password);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!strength.ok) nextErrors.password = "Your password does not meet all the rules yet.";
    if (confirm !== password) nextErrors.confirm = "The two passwords do not match.";
    setClientErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await submit();
  };

  if (status === "success") {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage type="success">Your password has been changed.</FormMessage>
        <p className="text-sm leading-relaxed text-muted">For your security, you are signed out everywhere else. Sign in with your new password.</p>
        <ButtonLink href="/login" size="lg" className="w-full">
          Sign in
        </ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="New password" required htmlFor="reset-password" error={errors.password}>
        {({ id, describedBy }) => (
          <>
            <PasswordInput
              id={id}
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={!!errors.password}
              aria-describedby={`${describedBy ?? ""} ${id}-rules`}
              maxLength={200}
              disabled={pending}
            />
            <PasswordChecklist
              id={`${id}-rules`}
              rules={PASSWORD_RULES}
              failedKeys={strength.failed.map((rule) => rule.key)}
              visible={password.length > 0}
              className="mt-3"
            />
          </>
        )}
      </Field>

      <Field label="Confirm new password" required htmlFor="reset-confirm" error={errors.confirm}>
        {({ describedBy }) => (
          <PasswordInput
            id="reset-confirm"
            name="confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            invalid={!!errors.confirm}
            aria-describedby={describedBy}
            maxLength={200}
            disabled={pending}
          />
        )}
      </Field>

      <FormError error={error} />
      {error && (error.code === "invalid_token" || error.status === 400) && (
        <div>
          <ButtonLink href="/forgot-password" variant="ghost" size="sm" className="-ml-4">
            Request a new link
          </ButtonLink>
        </div>
      )}

      <Button type="submit" size="lg" loading={pending} loadingText="Saving" className="mt-2 w-full">
        Set new password
      </Button>
    </form>
  );
}
