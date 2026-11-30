import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-shell";
import { AuthGate } from "@/components/auth/auth-gate";
import { LoginForm } from "@/components/auth/login-form";
import { safeNextPath } from "@/lib/client/types";

export const metadata = { title: "Sign in" };

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[]; registered?: string }>;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <AuthGate>
      <LoginContent searchParams={searchParams} />
    </AuthGate>
  );
}

// `searchParams` is read inside the Suspense boundary set by `AuthGate`.
async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <AuthCard
      title="Sign in"
      description="Welcome back. Sign in to your student, mentor or admin dashboard."
      footer={
        <p>
          Super administrator setup on a fresh installation?{" "}
          <Link href="/setup" className="font-medium text-red-700 underline-offset-4 hover:underline">
            First-run setup
          </Link>
        </p>
      }
    >
      <LoginForm next={safeNextPath(params.next)} registered={params.registered === "1"} />
    </AuthCard>
  );
}
