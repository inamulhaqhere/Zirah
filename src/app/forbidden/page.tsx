import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { Deferred } from "@/components/portal";
import { ButtonLink, Skeleton } from "@/components/ui";
import { homeFor } from "@/lib/client/types";
import { getCurrentSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Access denied" };

export default function ForbiddenPage() {
  return (
    <AuthShell>
      <AuthCard
        title="You can’t open this page"
        description="Your account doesn’t have the access needed for this part of ZIRAH Academy."
        footer={<DashboardLink />}
      >
        <ShieldAlert className="size-10 text-red" strokeWidth={1.5} aria-hidden />
        <p className="mt-4 text-sm leading-relaxed text-ink-700">
          If you think this is a mistake, ask an administrator to update your role or permissions.
        </p>
      </AuthCard>
    </AuthShell>
  );
}

// The link depends on the signed-in user, so it is loaded inside a Suspense boundary.
function DashboardLink() {
  return (
    <Deferred fallback={<Skeleton className="h-10 w-full" />}>
      <DashboardLinkContent />
    </Deferred>
  );
}

async function DashboardLinkContent() {
  const session = await getCurrentSession();
  return session ? (
    <ButtonLink href={homeFor(session.user.roleKey)} variant="secondary" size="sm">
      Go to your dashboard
    </ButtonLink>
  ) : (
    <ButtonLink href="/login" variant="secondary" size="sm">
      Sign in
    </ButtonLink>
  );
}
