import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo, Skeleton } from "@/components/ui";

const TAGLINE = "MASTERY. ORIGINALITY. BELONGING.";

/**
 * Centered layout for the auth pages (login, register, password reset, first-run setup):
 * the official lockup on top, one card in the middle, the tagline below.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-mist">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo variant="lockup" height={28} href="/" />
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-mist hover:text-ink"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            <span className="hidden sm:inline">Back to website</span>
            <span className="sr-only sm:hidden">Back to website</span>
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto w-full max-w-7xl px-4 py-5 text-center text-xs font-semibold tracking-[0.2em] text-muted sm:px-6 lg:px-8">
          {TAGLINE}
        </p>
      </footer>
    </div>
  );
}

export interface AuthCardProps {
  /** Page title, rendered as the only `<h1>`. */
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** Links or helper text under the form. */
  footer?: ReactNode;
}

/** The single card of an auth page. */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section className="rounded-panel border border-line bg-white p-6 shadow-soft sm:p-8">
      <div className="mb-6">
        <h1>{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>}
      </div>
      {children}
      {footer && <div className="mt-6 border-t border-line pt-5 text-sm text-muted">{footer}</div>}
    </section>
  );
}

/** Same silhouette as `AuthCard`, shown while the session is being checked. */
export function AuthCardSkeleton() {
  return (
    <div aria-hidden className="rounded-panel border border-line bg-white p-6 shadow-soft sm:p-8">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="mt-3 h-4 w-64" />
      <div className="mt-8 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
        <Skeleton className="mt-2 h-11 w-full rounded-full" />
      </div>
    </div>
  );
}
