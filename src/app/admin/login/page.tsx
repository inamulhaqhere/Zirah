import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Building2, History, ScrollText, ShieldCheck } from "lucide-react";
import { AdminLoginForm } from "@/components/auth/admin-login-form";
import { Logo } from "@/components/ui";
import { getCurrentSession } from "@/lib/auth/session";
import { canOpenAdminConsole } from "@/lib/client/admin-access";
import { homeFor } from "@/lib/client/types";

export const metadata: Metadata = {
  title: "Staff sign-in",
  description: "Sign in to the ZIRAH Academy administration console.",
  robots: { index: false, follow: false },
};

const INSIDE = [
  {
    icon: Building2,
    title: "Divisions and people",
    body: "Staff accounts, roles, permissions and division scope in one place.",
  },
  {
    icon: ScrollText,
    title: "Curriculum and delivery",
    body: "Courses, batches, attendance, progress and certificates the academy issues.",
  },
  {
    icon: History,
    title: "Records you can answer for",
    body: "Payments, inquiries and an audit trail of every change made in the console.",
  },
];

/** Already-signed-in staff skip the form; everyone else keeps the static shell. */
async function SignedInRedirect() {
  const session = await getCurrentSession();
  if (session) redirect(canOpenAdminConsole(session.user.roleKey) ? "/admin" : homeFor(session.user.roleKey));
  return null;
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
      <Suspense fallback={null}>
        <SignedInRedirect />
      </Suspense>
      {/* Brand panel — desktop only; the phone layout keeps a slim header instead. */}
      <aside className="zirah-on-dark relative hidden flex-col justify-between overflow-hidden bg-ink px-12 py-14 text-white lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-[28rem] rounded-full bg-red/12 blur-3xl"
        />
        <Logo variant="lockup" tone="light" height={34} href="/" className="relative" />

        <div className="relative mt-16 max-w-lg">
          <p className="text-xs font-semibold tracking-[0.18em] text-white/60 uppercase">Administration console</p>
          <h1 className="mt-4 text-white">The whole academy, one working desk.</h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/75">
            Staff sign-in for super administrators and academic managers. Everything below opens from the same
            sidebar, scoped to the divisions you are assigned to.
          </p>

          <ul className="mt-10 flex flex-col gap-6">
            {INSIDE.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span aria-hidden className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control border border-white/15 bg-white/5">
                  <Icon className="size-[18px] text-white/80" strokeWidth={1.75} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-white/70">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-12 flex items-start gap-3 border-t border-white/12 pt-6 text-sm text-white/65">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <p>
            Staff-only area. Every sign-in attempt and every change is written to the audit log.
          </p>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col bg-white">
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 lg:hidden">
          <Logo variant="lockup" height={24} href="/" />
          <span className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">Staff</span>
          <h1 className="sr-only">Sign in to the admin console</h1>
        </header>

        <div className="flex flex-1 items-center px-5 py-10 sm:px-10 lg:py-14">
          <div className="mx-auto w-full max-w-sm">
            <p className="text-xs font-semibold tracking-[0.18em] text-red-700 uppercase">Administration</p>
            <h2 className="mt-3 text-[1.75rem] leading-tight">Sign in to the console</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Use the staff email your academy administrator created for you. Students and mentors sign in from the
              academy portal instead.
            </p>

            <div className="mt-8">
              <AdminLoginForm />
            </div>

            <div className="mt-8 border-t border-line pt-6 text-sm text-muted">
              <p>
                Not staff?{" "}
                <Link href="/login" className="font-medium text-ink underline underline-offset-4 hover:text-red-700">
                  Academy sign-in
                </Link>
              </p>
              <p className="mt-2">
                <Link href="/" className="font-medium text-ink underline underline-offset-4 hover:text-red-700">
                  Back to zirah.academy
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
