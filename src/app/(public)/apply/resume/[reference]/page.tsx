import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/public/section";
import { ResumeSheetView } from "@/components/public/resume-sheet";
import { resumeSheetByToken } from "@/lib/services/application-resume";

export const instant = false;

export const metadata: Metadata = {
  title: "Your résumé · ZIRAH Academy",
  description: "A printable summary of your ZIRAH Academy application.",
  robots: { index: false, follow: false },
};

/**
 * The applicant's own printable résumé. Same credential as the draft itself: the token in the query
 * string. Without it we explain rather than 404, because mail clients truncate links.
 */
export default async function ApplicantResumePage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { reference } = await params;
  const { token } = await searchParams;

  if (!token) {
    return (
      <main id="main-content" tabIndex={-1} className="flex-1 py-16 outline-none">
        <Container>
          <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Application {reference}</p>
            <h1 className="mt-3 font-display text-2xl text-text">Open this page from your emailed link</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Your résumé is private. Use the link in your confirmation email, or look up your status first.
            </p>
            <Link href="/apply/status" className="mt-5 inline-block text-sm font-semibold text-accent hover:underline">
              Look up an application
            </Link>
          </div>
        </Container>
      </main>
    );
  }

  let sheet;
  try {
    sheet = await resumeSheetByToken(reference, token);
  } catch {
    return (
      <main id="main-content" tabIndex={-1} className="flex-1 py-16 outline-none">
        <Container>
          <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-8">
            <h1 className="font-display text-2xl text-text">That link is not valid any more</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              The résumé link may have been cut short by your mail app. Open the full link from the email, or look up
              your application with your reference and email.
            </p>
            <Link href="/apply/status" className="mt-5 inline-block text-sm font-semibold text-accent hover:underline">
              Look up an application
            </Link>
          </div>
        </Container>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 py-10 outline-none">
      <Container>
        <div className="print:hidden mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <Link href={`/apply/${reference}?token=${encodeURIComponent(token)}`} className="text-sm font-semibold text-accent hover:underline">
            Back to your application
          </Link>
          <p className="text-xs text-subtle">This page is only visible with your private link.</p>
        </div>
        <ResumeSheetView sheet={sheet} />
      </Container>
    </main>
  );
}
