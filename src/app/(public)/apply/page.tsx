import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, ClipboardList, GraduationCap, MailCheck } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { ButtonLink } from "@/components/ui";
import { getCourseList } from "@/components/public/data";
import { Container, Eyebrow } from "@/components/public/section";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { SiteCopy } from "@/components/public/site-copy";
import { PageBlocks } from "@/components/public/page-blocks";
import { ApplyWizard, type WizardCourse } from "@/components/public/apply-wizard";
import { listPaymentAccounts } from "@/lib/services/payment-accounts";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Apply online",
  description:
    "Apply to ZIRAH Academy in four short steps. Your progress is saved, so you can start on your phone and finish later. A mentor team reviews every application within three working days.",
  path: "/apply",
});

const PROMISES = [
  { icon: ClipboardList, title: "Four short steps", line: "About you, your course, your background, then review. Nothing repeats." },
  { icon: CalendarCheck, title: "Saved as you go", line: "Close the tab, switch device, come back. Your draft waits for you." },
  { icon: MailCheck, title: "Three working days", line: "Every application is read by a mentor team, not a form filter." },
];

export default async function ApplyPage() {
  const [result, paymentAccounts] = await Promise.all([getCourseList(), listPaymentAccounts()]);
  const courses: WizardCourse[] = result.items.map((c) => ({
    id: c.id,
    title: c.title,
    divisionCode: c.divisionCode,
    level: c.level,
  }));

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="desk-hero py-14 lg:py-20">
        <Container>
          <Breadcrumbs items={[{ label: "Apply" }]} />
          <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end">
            <div>
              <Eyebrow>
                <SiteCopy contentKey="apply.hero.eyebrow" fallback="Admissions · 2026 cohorts" />
              </Eyebrow>
              <h1 className="mt-4 max-w-2xl font-display text-4xl leading-[1.08] tracking-tight text-text lg:text-5xl">
                <SiteCopy contentKey="apply.hero.title" fallback="Start today. Finish on your own time." />
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted lg:text-lg">
                <SiteCopy
                  contentKey="apply.hero.intro"
                  fallback="Four steps, about four minutes. Your progress saves after every step, and the link we email you reopens the application on any device."
                  multiline
                />
              </p>
            </div>
            <ul className="grid gap-3">
              {PROMISES.map((p, index) => (
                <li key={p.title} className="flex items-start gap-3 rounded-xl border border-border bg-surface/70 p-4">
                  <p.icon className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold text-text">
                      <SiteCopy contentKey={`apply.promise.${index + 1}.title`} fallback={p.title} />
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted">
                      <SiteCopy contentKey={`apply.promise.${index + 1}.text`} fallback={p.line} multiline />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <section aria-labelledby="apply-form-title" className="py-10 lg:py-14">
        <Container>
          <h2 id="apply-form-title" className="sr-only">Application form</h2>
          {courses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
              <GraduationCap className="mx-auto size-8 text-accent" aria-hidden />
              <p className="mt-4 font-display text-xl text-text">The next cohort is being prepared</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                No course is open for applications right now. Leave us a note and the team will tell you the moment admissions open.
              </p>
              <ButtonLink href="/contact" variant="accent" className="mt-6">Talk to admissions</ButtonLink>
            </div>
          ) : (
            <ApplyWizard courses={courses} paymentAccounts={paymentAccounts} />
          )}
          <p className="mt-8 text-sm text-muted">
            Already applied?{" "}
            <Link href="/apply/status" className="font-medium text-accent underline-offset-4 hover:underline">
              Track your application
            </Link>
            .
          </p>
        </Container>
      </section>
      <PageBlocks page="/apply" />
    </main>
  );
}
