import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { homeFor } from "@/lib/client/types";
import { AuthCardSkeleton } from "./auth-shell";

/**
 * Wraps an auth page: visitors who are already signed in go straight to their
 * portal. The session read streams in behind a skeleton so the static shell stays instant.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignedInRedirect>{children}</SignedInRedirect>
    </Suspense>
  );
}

async function SignedInRedirect({ children }: { children: ReactNode }) {
  const session = await getCurrentSession();
  if (session) redirect(homeFor(session.user.roleKey));
  return children;
}
