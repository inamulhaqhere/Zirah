"use client";

import Link from "next/link";

/** Error boundary for the mentor portal: renders inside the portal shell. */
export default function MentorError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
      <div className="rounded-card border border-border bg-surface p-8">
        <p className="text-xs font-semibold tracking-[0.18em] text-muted uppercase">Mentor portal</p>
        <h2 className="mt-3 font-display text-2xl text-text">Something went wrong</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          This page could not load. Your data is safe, so try again or head back to your overview.
        </p>
        {error.digest ? <p className="mt-3 text-xs text-muted">Reference: {error.digest}</p> : null}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href="/portal/mentor"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-semibold text-text transition-colors hover:bg-surface-2"
          >
            Back to overview
          </Link>
        </div>
      </div>
    </section>
  );
}
