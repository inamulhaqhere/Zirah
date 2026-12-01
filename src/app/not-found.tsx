import Link from "next/link";

/** Root not-found page: must stand alone, outside any portal or public shell. */
export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center bg-bg px-4 py-16 text-text">
      <div className="mx-auto w-full max-w-xl">
        <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">ZIRAH Academy</p>
        <h1 className="mt-3 font-display text-3xl text-balance">This page isn&apos;t on the timetable.</h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          The link may be wrong or the page may have moved. Head back home, or find the course you were looking for.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90"
          >
            Back to home
          </Link>
          <Link
            href="/courses"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-semibold text-text transition-colors hover:bg-surface-2"
          >
            Browse courses
          </Link>
        </div>
      </div>
    </main>
  );
}
