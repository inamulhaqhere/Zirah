import { ButtonLink } from "@/components/ui";
import { AuthCard } from "@/components/auth/auth-shell";
import { AuthGate } from "@/components/auth/auth-gate";
import { SetupForm } from "@/components/auth/setup-form";
import { load } from "@/lib/client/server";

export const metadata = { title: "Initial setup" };

interface SetupStatus {
  needed?: boolean;
}

/** First-run Super Admin bootstrap. `GET /api/auth/setup` tells whether it is still needed. */
export default function SetupPage() {
  return (
    <AuthGate>
      <SetupContent />
    </AuthGate>
  );
}

async function SetupContent() {
  const result = await load<SetupStatus>("/api/auth/setup");
  const notNeeded = result.ok && result.data.needed === false;

  return (
    <AuthCard
      title={notNeeded ? "Setup is already complete" : "Create the first administrator"}
      description={
        notNeeded
          ? "An administrator account already exists, so this page is closed for security."
          : "A new installation has no administrator yet. This form creates the first Super Administrator. It only works while no Super Administrator exists."
      }
    >
      {notNeeded ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-muted">Sign in with the existing administrator account instead.</p>
          <ButtonLink href="/login" size="lg">
            Go to sign in
          </ButtonLink>
        </div>
      ) : result.ok ? (
        <SetupForm />
      ) : (
        <p className="text-sm leading-relaxed text-muted">
          Setup status could not be checked ({result.error.message}). Reload the page to try again.
        </p>
      )}
    </AuthCard>
  );
}
