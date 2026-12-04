import type { Metadata } from "next";
import Link from "next/link";
import { ApplyWizard, type WizardCourse } from "@/components/public/apply-wizard";
import { listPaymentAccounts } from "@/lib/services/payment-accounts";
import { Container } from "@/components/public/section";
import { getCourseList } from "@/components/public/data";
import { resumeApplication } from "@/lib/services/admissions";

export const instant = false;

export const metadata: Metadata = {
  title: "Your application · ZIRAH Academy",
  description: "Continue a saved ZIRAH Academy application.",
  robots: { index: false, follow: false },
};

/**
 * Private resume page reached from the emailed link. The link carries the token; without a
 * valid one we show a plain explanation instead of an error page, because this URL is also
 * where people land when a mail client truncates the query string.
 */
export default async function ResumeApplicationPage({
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
            <h1 className="mt-3 font-display text-2xl text-text">Open your application from the emailed link</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              For your privacy this page needs the private link from your confirmation email. Lost it? Look up your
              status with your reference and the email you applied with.
            </p>
            <Link href="/apply/status" className="mt-6 inline-block font-medium text-accent underline-offset-4 hover:underline">
              Track your application
            </Link>
          </div>
        </Container>
      </main>
    );
  }

  let draft;
  try {
    draft = await resumeApplication(token);
  } catch {
    // An expired or mistyped token must not read as a crash: fall back to the lookup page.
    draft = null;
  }
  if (!draft) {
    return (
      <main id="main-content" tabIndex={-1} className="flex-1 py-16 outline-none">
        <Container>
          <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-8">
            <h1 className="font-display text-2xl text-text">That link has expired</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Application {reference} still exists — we just cannot open it from this link any more. Look it up with your
              reference and email, or start a fresh application with the same email and we will keep the one you already have.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/apply/status" className="font-medium text-accent underline-offset-4 hover:underline">Track your application</Link>
              <Link href="/apply" className="font-medium text-accent underline-offset-4 hover:underline">Start a new application</Link>
            </div>
          </div>
        </Container>
      </main>
    );
  }
  if (draft.status !== "DRAFT") {
    return (
      <main id="main-content" tabIndex={-1} className="flex-1 py-16 outline-none">
        <Container>
          <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Application {draft.reference}</p>
            <h1 className="mt-3 font-display text-2xl text-text">This application has been submitted</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              You submitted {draft.courseTitle ? `your application for ${draft.courseTitle}` : "your application"} and it is
              with the admissions team. Nothing else is needed from you right now.
            </p>
            <Link href="/apply/status" className="mt-6 inline-block font-medium text-accent underline-offset-4 hover:underline">
              Check its status
            </Link>
          </div>
        </Container>
      </main>
    );
  }

  const [result, paymentAccounts] = await Promise.all([getCourseList(), listPaymentAccounts()]);
  const courses: WizardCourse[] = result.items.map((c) => ({
    id: c.id,
    title: c.title,
    divisionCode: c.divisionCode,
    level: c.level,
  }));

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 py-10 lg:py-16 outline-none">
      <Container>
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Welcome back, {draft.firstName ?? "applicant"}</p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-text">Continue application {draft.reference}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Everything you saved is below. Pick up at step {draft.currentStep} and change anything you like.
          </p>
        </div>
        <ApplyWizard
          courses={courses}
          paymentAccounts={paymentAccounts}
          initial={{
            token,
            reference: draft.reference,
            currentStep: draft.currentStep,
            firstName: draft.firstName,
            lastName: draft.lastName,
            email: draft.email,
            phone: draft.phone,
            divisionCode: draft.divisionCode,
            courseId: draft.courseId,
            education: draft.education,
            motivation: draft.motivation,
            availability: draft.availability,
          }}
        />
      </Container>
    </main>
  );
}
