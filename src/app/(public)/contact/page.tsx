import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { MailCheck, Clock, Inbox, type LucideIcon } from "lucide-react";
import { InquiryForm } from "@/components/public/inquiry-form";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { PageBlocks } from "@/components/public/page-blocks";
import { Container, Eyebrow } from "@/components/public/section";
import { SiteCopy } from "@/components/public/site-copy";
import { getHiddenSections, isSectionVisible } from "@/lib/services/site-content";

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

export default async function ContactPage() {
  const hidden = await getHiddenSections();
  const show = (id: string) => isSectionVisible(hidden, "/contact", id);
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-24">
        <Container>
          <Breadcrumbs items={[{ label: "Contact" }]} />
          <Eyebrow>
            <SiteCopy contentKey="contact.hero.eyebrow" fallback="CONTACT" />
          </Eyebrow>
          <h1 className="mt-4 max-w-3xl text-balance">
            <SiteCopy contentKey="contact.hero.title" fallback="How can we help?" />
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            <SiteCopy
              contentKey="contact.hero.intro"
              fallback="Questions about a program, a division or enrollment are welcome. Send a message and the team replies by email."
              multiline
            />
          </p>
        </Container>
      </section>

      <section aria-labelledby="inquiry-form-title" className="py-14 lg:py-20" hidden={!show("form")}>
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
          <div className="rounded-panel border border-line bg-white p-6 shadow-soft sm:p-8">
            <h2 id="inquiry-form-title" className="font-sans text-xl font-semibold tracking-normal text-ink">
              <SiteCopy contentKey="contact.form.title" fallback="Send an inquiry" />
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              <SiteCopy contentKey="contact.form.note" fallback="Fields marked with * are required." />
            </p>
            <div className="mt-6">
              <InquiryForm />
            </div>
          </div>

          <aside aria-labelledby="next-steps-title" hidden={!show("next")}>
            <h2 id="next-steps-title" className="font-sans text-xl font-semibold tracking-normal text-ink">
              <SiteCopy contentKey="contact.next.title" fallback="What happens next" />
            </h2>
            <ol className="mt-6 space-y-6">
              {NEXT_STEPS.map(({ icon: Icon, title, text }, index) => (
                <li key={title} className="flex items-start gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-sans text-base font-semibold tracking-normal text-ink">
                      <SiteCopy contentKey={`contact.next.${index + 1}.title`} fallback={title} />
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      <SiteCopy contentKey={`contact.next.${index + 1}.text`} fallback={text} multiline />
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-8 rounded-card bg-mist p-4 text-sm leading-relaxed text-ink-700">
              <SiteCopy
                contentKey="contact.footnote"
                fallback="This form is for general inquiries. It does not create an account or enroll you in a course."
                multiline
              />{" "}
              To study, create an account through{" "}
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
