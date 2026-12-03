import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Mail, Wrench } from "lucide-react";
import type { Maintenance } from "@/lib/services/maintenance";

/**
 * Full-page maintenance notice. Shown instead of the public site while the
 * maintenance setting is on; staff still get a way in.
 */
export function MaintenanceScreen({ maintenance, supportEmail }: { maintenance: Maintenance; supportEmail?: string | null }) {
  return (
    <main id="main-content" className="relative flex min-h-dvh flex-col overflow-hidden bg-[#0b1410] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 20%, #7ee2a8 0, transparent 42%), radial-gradient(circle at 82% 12%, #d9c48a 0, transparent 38%), radial-gradient(circle at 60% 90%, #3f8f6b 0, transparent 46%)",
        }}
      />
      <header className="relative z-10 flex items-center justify-between px-6 py-6 sm:px-10">
        <Image src="/brand/zirah-academy-logo-white.svg" alt="ZIRAH Academy" width={148} height={32} priority />
        <Link
          href="/portal"
          className="rounded-full border border-white/25 px-4 py-2 text-sm font-medium text-white/80 transition hover:border-white/60 hover:text-white"
        >
          Staff sign in
        </Link>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 pb-16 sm:px-10">
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-[0.18em] text-[#a8e6c0] uppercase">
          <Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Scheduled maintenance
        </span>
        <h1 className="mt-6 font-display text-4xl leading-[1.05] tracking-tight text-white sm:text-6xl">{maintenance.title}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">{maintenance.message}</p>

        <dl className="mt-10 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-5">
            <dt className="text-xs font-semibold tracking-[0.14em] text-white/50 uppercase">Status</dt>
            <dd className="mt-2 text-lg font-medium text-[#a8e6c0]">Upgrading now</dd>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-5">
            <dt className="text-xs font-semibold tracking-[0.14em] text-white/50 uppercase">Expected back</dt>
            <dd className="mt-2 text-lg font-medium text-white">{maintenance.until || "Shortly — we will notify you"}</dd>
          </div>
        </dl>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            href="/portal"
            className="inline-flex items-center gap-2 rounded-full bg-[#a8e6c0] px-6 py-3 text-sm font-semibold text-[#0b1410] transition hover:bg-white"
          >
            Student &amp; mentor portals <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {supportEmail ? (
            <a
              href={`mailto:${supportEmail}`}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-medium text-white/80 transition hover:border-white/60 hover:text-white"
            >
              <Mail className="h-4 w-4" aria-hidden="true" /> {supportEmail}
            </a>
          ) : null}
        </div>

        <p className="mt-12 text-sm text-white/45">
          Portals stay online for enrolled students and mentors. Thank you for your patience.
        </p>
      </div>
    </main>
  );
}
