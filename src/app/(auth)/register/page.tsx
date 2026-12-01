import { AuthCard } from "@/components/auth/auth-shell";
import { AuthFooterLink } from "@/components/auth/auth-footer";
import { AuthGate } from "@/components/auth/auth-gate";
import { RegisterForm } from "@/components/auth/register-form";
import { safeNextPath } from "@/lib/client/types";

export const metadata = { title: "Create an account" };

interface RegisterPageProps {
  searchParams: Promise<{ invite?: string | string[]; next?: string | string[] }>;
}

export default function RegisterPage({ searchParams }: RegisterPageProps) {
  return (
    <AuthGate>
      <RegisterContent searchParams={searchParams} />
    </AuthGate>
  );
}

async function RegisterContent({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const raw = Array.isArray(params.invite) ? params.invite[0] : params.invite;
  const inviteToken = raw && /^[A-Za-z0-9_-]{16,256}$/.test(raw) ? raw : null;
  const invited = inviteToken !== null;
  const next = safeNextPath(params.next);

  return (
    <AuthCard
      title={invited ? "Accept your invitation" : "Create your account"}
      description={
        invited
          ? "Set up the account your ZIRAH Academy invitation was issued for."
          : "Join ZIRAH Academy as a student. It takes less than a minute."
      }
      footer={
        <p>
          Already have an account?{" "}
          <AuthFooterLink href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Sign in</AuthFooterLink>
        </p>
      }
    >
      <RegisterForm inviteToken={inviteToken} next={next} />
    </AuthCard>
  );
}
