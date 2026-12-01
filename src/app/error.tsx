"use client";

import Link from "next/link";

/** Error boundary for every page under the root layout (public site, auth screens, portal). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col justify-center px-4 py-16">
      <div className="rounded-card border border-line bg-surface p-8">
        <p className="text-xs uppercase tracking-[0.14em] text-ink-500">ZIRAH Academy</p>
        <h1 className="mt-3 font-display text-2xl text-ink-900">This page didn’t load</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-700">
          Something went wrong on our side, and your data is safe. Try again, or go back to the homepage.
        </p>
        {error.digest ? <p className="mt-3 text-xs text-ink-500">Reference: {error.digest}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-800"
          >
            Try again
          </button>
          <Link href="/" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink-900 hover:bg-ink-50">
            Back to homepage
          </Link>
        </div>
      </div>
    </main>
  );
}
