"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Container } from "@/components/public/section";

/** Route-level error boundary for the public website. Shown inside the public header and footer. */
export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[public] page error:", error);
  }, [error]);

  return (
    <main id="main-content" className="flex-1 bg-white py-20 lg:py-28">
      <Container>
        <div className="mx-auto max-w-2xl">
          <p className="text-xs font-bold tracking-[0.2em] text-red-700 uppercase">Error</p>
          <h1 className="mt-4">Something went wrong</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            An unexpected error occurred while showing this page. Your data has not been affected.
            Try again, or return to the home page.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-12 items-center justify-center rounded-full bg-red px-6 text-base font-semibold text-white transition-colors hover:bg-red-800 active:bg-red-900"
            >
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex h-12 items-center justify-center rounded-full border border-ink px-6 text-base font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
            >
              Go to home page
            </Link>
          </div>
        </div>
      </Container>
    </main>
  );
}
