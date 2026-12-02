import Link from "next/link";
import { Compass, LayoutDashboard } from "lucide-react";

/** Not-found inside the portals: offer the desks, not the marketing site. */
export default function PortalNotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center px-4 py-16">
      <div className="w-full max-w-lg rounded-panel border border-line bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
          <Compass className="size-6" strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="mt-5 font-display text-2xl text-ink">That page is not in this portal.</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The link may be old, or the record may have been removed. Your desk is one tap away.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            href="/portal/student"
            className="inline-flex min-h-11 items-center gap-2 rounded-control bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-800"
          >
            <LayoutDashboard className="size-4" strokeWidth={2} aria-hidden />
            Student desk
          </Link>
          <Link
            href="/portal/mentor"
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line px-4 text-sm font-semibold text-ink hover:bg-mist"
          >
            Mentor desk
          </Link>
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line px-4 text-sm font-semibold text-ink hover:bg-mist"
          >
            Admin console
          </Link>
        </div>
      </div>
    </main>
  );
}
