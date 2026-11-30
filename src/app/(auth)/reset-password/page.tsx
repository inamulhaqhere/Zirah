import { ShieldX } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { AuthCard } from "@/components/auth/auth-shell";
import { AuthGate } from "@/components/auth/auth-gate";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = { title: "Choose a new password" };

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  return (
    <AuthGate>
      <ResetContent searchParams={searchParams} />
    </AuthGate>
  );
}

async function ResetContent({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const raw = Array.isArray(params.token) ? params.token[0] : params.token;
  const token = raw && /^[A-Za-z0-9_-]{16,256}$/.test(raw) ? raw : null;

  if (!token) {
    return (
      <AuthCard title="This reset link is not valid" description="Reset links are single-use and expire after 30 minutes.">
        <div className="flex flex-col gap-4">
          <p className="flex items-start gap-3 text-sm text-ink-700">
            <ShieldX className="mt-0.5 size-5 shrink-0 text-red-700" strokeWidth={1.75} aria-hidden />
            Ask for a new link and it will be emailed to you within a minute.
          </p>
          <ButtonLink href="/forgot-password" size="md">
            Request a new reset link
          </ButtonLink>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="Your new password replaces the current one and signs you out on every other device."
    >
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
