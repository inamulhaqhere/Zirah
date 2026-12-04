import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteCopy } from "./site-copy";

type Faq = { q: string; a: string };

export const HOME_FAQS: Faq[] = [
  {
    q: "Do I need a technical background to start?",
    a: "No. Programmes start with the fundamentals and build up. What matters is consistent practice — every course shows its prerequisites before you enrol.",
  },
  {
    q: "Are classes online or on campus?",
    a: "Both formats exist depending on the division. Each programme page lists the schedule, mentors and how sessions run.",
  },
  {
    q: "How do I know a certificate counts?",
    a: "Every certificate has a public verification code. Open Verify in the footer and paste the code to see the holder and the programme.",
  },
  {
    q: "Can I switch division after enrolling?",
    a: "Yes, through a cross-division request. The academic office reviews it and you keep your progress in the courses you already finished.",
  },
  {
    q: "What if I miss a live session?",
    a: "Recorded sessions and materials stay in your student portal, and mentors hold open hours each week for questions.",
  },
];

/** FAQ accordion built on <details> so it works without JavaScript. */
export function FaqSection({ title = "Questions people ask before joining", items = HOME_FAQS }: { title?: string; items?: Faq[] }) {
  const isHome = items === HOME_FAQS;
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:py-24" aria-labelledby="faq-heading">
      {isHome ? (
        <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">
          <SiteCopy contentKey="home.faq.eyebrow" fallback="Answers" />
        </p>
      ) : (
        <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Answers</p>
      )}
      <h2 id="faq-heading" className="mt-3 font-display text-3xl tracking-tight sm:text-4xl">
        {isHome ? <SiteCopy contentKey="home.faq.title" fallback={title} /> : title}
      </h2>
      <div className="mt-8 divide-y divide-line border-y border-line">
        {items.map((item, index) => (
          <details key={item.q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-left font-medium text-ink marker:hidden">
              {isHome ? <SiteCopy contentKey={`home.faq.${index + 1}.q`} fallback={item.q} /> : item.q}
              <span className="mt-1 text-muted transition group-open:rotate-45" aria-hidden="true">
                +
              </span>
            </summary>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
              {isHome ? <SiteCopy contentKey={`home.faq.${index + 1}.a`} fallback={item.a} multiline /> : item.a}
            </p>
          </details>
        ))}
      </div>
      <Link href="/contact" className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline">
        {isHome ? (
          <SiteCopy contentKey="home.faq.footer" fallback="Still have a question? Talk to admissions" />
        ) : (
          "Still have a question? Talk to admissions"
        )}{" "}
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}
