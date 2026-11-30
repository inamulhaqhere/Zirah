"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, FormMessage, Input } from "@/components/ui";
import { PasswordInput } from "@/components/auth/password-input";
import { FormError, authHint, mergedErrors } from "@/components/auth/form-helpers";
import { apiFetch } from "@/lib/client/api";
import { canOpenAdminConsole, roleLabel } from "@/lib/client/admin-access";
import { isEmail } from "@/lib/client/password";
import type { SessionResponse } from "@/lib/client/types";
import { useSubmit } from "@/lib/client/use-submit";

interface LoginResponse {
  user?: { roleKey?: string };
}

type Outcome = { kind: "staff" } | { kind: "other"; role: string };

/**
 * Staff sign-in for `/admin/login`. Signs in through the same API as the academy
 * sign-in, then either opens the console or signs the account back out and says why.
 */
export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [rejectedRole, setRejectedRole] = useState<string | null>(null);

  const { pending, error, submit } = useSubmit<Outcome>(
    async () => {
      const result = await apiFetch<LoginResponse>("/api/auth/login", { method: "POST", body: { email: email.trim(), password } });
      // The role comes from the server session, never from the form.
      const me = await apiFetch<SessionResponse>("/api/auth/me");
      const role = me?.user?.roleKey ?? result?.user?.roleKey ?? null;
      if (canOpenAdminConsole(role) || !role) return { kind: "staff" };
      // Not staff: drop the session again so the browser is not left half signed in.
      await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      return { kind: "other", role };
    },
    {
      onSuccess: (outcome) => {
        if (outcome.kind === "staff") {
          router.replace("/admin");
          router.refresh();
          return;
        }
        setRejectedRole(outcome.role);
      },
    }
  );

  const errors = mergedErrors(clientErrors, error);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRejectedRole(null);
    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = "Enter your staff email address.";
    else if (!isEmail(email)) nextErrors.email = "Enter a valid email address.";
    if (!password) nextErrors.password = "Enter your password.";
    setClientErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await submit();
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {rejectedRole && (
        <FormMessage type="error">
          That account is a {roleLabel(rejectedRole)} account, so it cannot open the admin console. Sign in at the{" "}
          <Link href="/login" className="font-medium underline underline-offset-4">
            academy sign-in
          </Link>{" "}
          instead.
        </FormMessage>
      )}

      <Field label="Staff email" required htmlFor="admin-email" error={errors.email}>
        {({ describedBy }) => (
          <Input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="you@zirah.academy"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={!!errors.email}
            aria-describedby={describedBy}
            maxLength={254}
            disabled={pending}
          />
        )}
      </Field>

      <Field
        label="Password"
        required
        htmlFor="admin-password"
        error={errors.password}
        hint={
          <Link href="/forgot-password" className="font-medium text-red-700 underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        }
      >
        {({ describedBy }) => (
          <PasswordInput
            id="admin-password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!errors.password}
            aria-describedby={describedBy}
            maxLength={200}
            disabled={pending}
          />
        )}
      </Field>

      <FormError error={error} />
      {authHint(error) && <p className="text-sm text-muted">{authHint(error)}</p>}

      <Button type="submit" size="lg" loading={pending} loadingText="Checking access" className="mt-1 w-full">
        Sign in to the console
      </Button>
    </form>
  );
}
