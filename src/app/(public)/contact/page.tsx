import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { MailCheck, Clock, Inbox, type LucideIcon } from "lucide-react";
import { InquiryForm } from "@/components/public/inquiry-form";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { PageBlocks } from "@/components/public/page-blocks";
import { Container, Eyebrow } from "@/components/public/section";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description:
    "Send an inquiry to Zirah Academy about a program, a division or enrollment. The team replies by email.",
  path: "/contact",
});

const NEXT_STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Inbox,
    title: "Your message is saved",
    text: "The inquiry goes into the Academy's inquiry inbox, where staff can see it and track its status.",
  },
  {
    icon: MailCheck,
    title: "A person replies by email",
    text: "A staff member answers to the email address you gave. Email is how the Academy stays in touch about inquiries.",
  },
  {
    icon: Clock,
    title: "For anything urgent",
    text: "If you are already a student, contact your mentor through the Student Portal instead.",
  },
];

export default function ContactPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-24">
        <Container>
          <Breadcrumbs items={[{ label: "Contact" }]} />
          <Eyebrow>CONTACT</Eyebrow>
          <h1 className="mt-4 max-w-3xl text-balance">How can we help?</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            Questions about a program, a division or enrollment are welcome. Send a message and the
            team replies by email.
          </p>
        </Container>
      </section>

      <section aria-labelledby="inquiry-form-title" className="py-14 lg:py-20">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
          <div className="rounded-panel border border-line bg-white p-6 shadow-soft sm:p-8">
            <h2 id="inquiry-form-title" className="font-sans text-xl font-semibold tracking-normal text-ink">
              Send an inquiry
            </h2>
            <p className="mt-1.5 text-sm text-muted">Fields marked with * are required.</p>
            <div className="mt-6">
              <InquiryForm />
            </div>
          </div>

          <aside aria-labelledby="next-steps-title">
            <h2 id="next-steps-title" className="font-sans text-xl font-semibold tracking-normal text-ink">
              What happens next
            </h2>
            <ol className="mt-6 space-y-6">
              {NEXT_STEPS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-sans text-base font-semibold tracking-normal text-ink">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-8 rounded-card bg-mist p-4 text-sm leading-relaxed text-ink-700">
              This form is for general inquiries. It does not create an account or enroll you in a
              course. To study, create an account through{" "}
              <Link href="/register" className="rounded-full font-semibold text-ink underline decoration-red decoration-2 underline-offset-4 hover:text-red">
                Join the Academy
              </Link>
              .
            </p>
          </aside>
        </Container>
      </section>
      <PageBlocks page="/contact" />
    </main>
  );
}
