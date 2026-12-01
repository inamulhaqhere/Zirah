"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Award, BadgeCheck } from "lucide-react";
import { Button, Field, Input, Select } from "@/components/ui";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordChecklist } from "@/components/auth/password-checklist";
import { FormError, authHint, mergedErrors } from "@/components/auth/form-helpers";
import { apiFetch } from "@/lib/client/api";
import { isEmail, PASSWORD_RULES, assessPassword } from "@/lib/client/password";
import { homeFor, roleLabel, type PublicUser } from "@/lib/client/types";
import { useSubmit } from "@/lib/client/use-submit";

export interface RegisterFormProps {
  /** Invitation token from `?invite=`: hides the division choice, the role comes from the invitation. */
  inviteToken: string | null;
  /** Same-origin path from `?next=` (already validated), e.g. the course the visitor wanted to enroll in. */
  next?: string | null;
}

interface RegisterResponse {
  user?: Pick<PublicUser, "roleKey" | "firstName">;
  invited?: boolean;
}

const DIVISIONS = [
  { value: "NATIONAL", label: "National (Pakistan)" },
  { value: "INTERNATIONAL", label: "International" },
];

/** Student sign-up (`POST /api/auth/register`), or activation of a staff invitation. */
export function RegisterForm({ inviteToken, next = null }: RegisterFormProps) {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", divisionCode: "NATIONAL", password: "" });
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<RegisterResponse["user"] | null>(null);

  const strength = assessPassword(form.password, form.email);
  const invited = !!inviteToken;

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const { pending, error, submit } = useSubmit(
    async () => {
      const body: Record<string, string> = {
        email: form.email.trim(),
        password: form.password,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
      };
      if (form.phone.trim()) body.phone = form.phone.trim();
      if (invited) body.inviteToken = inviteToken;
      else body.divisionCode = form.divisionCode;
      const result = await apiFetch<RegisterResponse>("/api/auth/register", { method: "POST", body });
      // Registration does not open a session: sign in with the same credentials.
      try {
        await apiFetch("/api/auth/login", { method: "POST", body: { email: body.email, password: form.password } });
      } catch {
        router.replace(next ? `/login?registered=1&next=${encodeURIComponent(next)}` : "/login?registered=1");
        return null;
      }
      return result?.user ?? null;
    },
    {
      onSuccess: (user) => {
        if (!user) return;
        if (invited) setCreated(user);
        else {
          router.replace(next ?? homeFor(user?.roleKey));
          router.refresh();
        }
      },
    }
  );

  const errors = mergedErrors(clientErrors, error);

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

  if (created) {
    return (
      <section className="rounded-panel border border-line bg-white p-6 text-center shadow-soft sm:p-8">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-50 text-success-700">
          <BadgeCheck className="size-7" strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="mt-5">Welcome to the Academy</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Your staff account is ready. You have joined as <strong className="font-semibold text-ink">{roleLabel(created.roleKey)}</strong>.
        </p>
        <Button size="lg" className="mt-6 w-full" onClick={() => router.replace(homeFor(created.roleKey))}>
          Go to your dashboard
        </Button>
      </section>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {invited ? (
        <div className="flex items-start gap-3 rounded-control border border-info-200 bg-info-50 p-3 text-sm text-ink-700">
          <Award className="mt-0.5 size-5 shrink-0 text-info-700" strokeWidth={1.75} aria-hidden />
          <p>
            You were invited to join ZIRAH Academy as a staff member. Your role and division come from the invitation; create your account with the
            email address it was sent to.
          </p>
        </div>
      ) : (
        <p className="rounded-control border border-line bg-mist p-3 text-sm text-ink-700">
          Registration creates a <strong className="font-semibold text-ink">student</strong> account. Staff accounts are created by invitation only.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="First name" required htmlFor="register-first-name" error={errors.firstName}>
          {({ describedBy }) => (
            <Input
              id="register-first-name"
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
        <Field label="Last name" required htmlFor="register-last-name" error={errors.lastName}>
          {({ describedBy }) => (
            <Input
              id="register-last-name"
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

      <Field
        label="Email"
        required
        htmlFor="register-email"
        error={errors.email}
        hint={invited ? "Use the address the invitation was sent to." : undefined}
      >
        {({ describedBy }) => (
          <Input
            id="register-email"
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

      {!invited && (
        <Field
          label="Division"
          required
          htmlFor="register-division"
          error={errors.divisionCode}
          hint="Programmes for students based in Pakistan, or our English-language international division."
        >
          {({ describedBy }) => (
            <Select
              id="register-division"
              name="divisionCode"
              value={form.divisionCode}
              onChange={set("divisionCode")}
              invalid={!!errors.divisionCode}
              aria-describedby={describedBy}
              disabled={pending}
            >
              {DIVISIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      <Field label="Phone (optional)" htmlFor="register-phone" error={errors.phone}>
        {({ describedBy }) => (
          <Input
            id="register-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={form.phone}
            onChange={set("phone")}
            invalid={!!errors.phone}
            aria-describedby={describedBy}
            maxLength={32}
            disabled={pending}
          />
        )}
      </Field>

      <Field
        label="Password"
        required
        htmlFor="register-password"
        error={errors.password}
        hint={<span className="block">Your password must meet every rule below.</span>}
      >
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

      <FormError error={error} />
      {authHint(error) && <p className="text-sm text-muted">{authHint(error)}</p>}

      {error?.status === 409 && (
        <p className="text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-red-700 underline-offset-4 hover:underline">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/forgot-password" className="font-medium text-red-700 underline-offset-4 hover:underline">
            reset your password
          </Link>
          .
        </p>
      )}

      <Button type="submit" size="lg" loading={pending} loadingText="Creating account" className="mt-2 w-full" disabled={!strength.ok && !pending}>
        Create account
      </Button>

      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-red-700 underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
