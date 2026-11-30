"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, FormMessage, Input } from "@/components/ui";
import { PasswordInput } from "@/components/auth/password-input";
import { FormError, authHint, mergedErrors } from "@/components/auth/form-helpers";
import { apiFetch } from "@/lib/client/api";
import { isEmail } from "@/lib/client/password";
import { homeFor, type PublicUser, type SessionResponse } from "@/lib/client/types";
import { useSubmit } from "@/lib/client/use-submit";

export interface LoginFormProps {
  /** In-app path to open after signing in. */
  next: string | null;
  /** Shown when the visitor arrives from the registration page. */
  registered?: boolean;
}

interface LoginResponse {
  user?: Pick<PublicUser, "roleKey">;
}

/** Signs in through `POST /api/auth/login`, then opens the role's home (or a safe `next` path). */
export function LoginForm({ next, registered }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const { pending, error, submit } = useSubmit(
    async () => {
      const result = await apiFetch<LoginResponse>("/api/auth/login", { method: "POST", body: { email: email.trim(), password } });
      // The role is read from the server session, never from the form.
      const me = await apiFetch<SessionResponse>("/api/auth/me");
      return me?.user?.roleKey ?? result?.user?.roleKey ?? null;
    },
    {
      onSuccess: (role) => {
        router.replace(next ?? homeFor(role));
        router.refresh();
      },
    }
  );

  const errors = mergedErrors(clientErrors, error);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = "Enter your email address.";
    else if (!isEmail(email)) nextErrors.email = "Enter a valid email address.";
    if (!password) nextErrors.password = "Enter your password.";
    setClientErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await submit();
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {registered && <FormMessage type="success">Your account has been created. Sign in to continue.</FormMessage>}

      <Field label="Email" required htmlFor="login-email" error={errors.email}>
        {({ describedBy }) => (
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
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

      <Field
        label="Password"
        required
        htmlFor="login-password"
        error={errors.password}
        hint={
          <Link href="/forgot-password" className="font-medium text-red-700 underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        }
      >
        {({ describedBy }) => (
          <PasswordInput
            id="login-password"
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

      <Button type="submit" size="lg" loading={pending} loadingText="Signing in" className="mt-2 w-full">
        Sign in
      </Button>

      <p className="text-center text-sm text-muted">
        New to the Academy?{" "}
        <Link href="/register" className="font-medium text-red-700 underline-offset-4 hover:underline">
          Create a student account
        </Link>
      </p>
    </form>
  );
}
