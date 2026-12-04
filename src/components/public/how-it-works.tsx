import { CalendarCheck, ClipboardCheck, GraduationCap, MessagesSquare } from "lucide-react";
import { SiteCopy } from "./site-copy";

const STEPS = [
  {
    icon: MessagesSquare,
    title: "Talk to admissions",
    body: "A real conversation about where you are and where you want to be. No pressure, no sales script.",
  },
  {
    icon: ClipboardCheck,
    title: "Pick the right programme",
    body: "Every course lists its prerequisites, schedule and outcomes, so you choose with the facts in front of you.",
  },
  {
    icon: CalendarCheck,
    title: "Learn with a mentor",
    body: "Live sessions, recorded material and open hours. Your mentor reviews your work and tells you what to fix.",
  },
  {
    icon: GraduationCap,
    title: "Graduate with proof",
    body: "Assessments are graded against rubrics, and your certificate carries a public verification code.",
  },
];

/** Four-step explainer: what actually happens from first message to certificate. */
export function HowItWorks() {
  return (
    <section className="border-y border-line bg-mist/50" aria-labelledby="how-heading">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">
          <SiteCopy contentKey="home.how.eyebrow" fallback="How it works" />
        </p>
        <h2 id="how-heading" className="mt-3 max-w-2xl font-display text-3xl tracking-tight sm:text-4xl">
          <SiteCopy contentKey="home.how.title" fallback="From first message to a certificate anyone can verify" />
        </h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative rounded-2xl border border-line bg-white p-5 shadow-sm">
              <span className="absolute top-4 right-4 font-display text-3xl text-line tabular-nums" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <step.icon className="size-5 text-accent" aria-hidden="true" />
              <h3 className="mt-4 font-semibold text-ink">
                <SiteCopy contentKey={`home.how.${index + 1}.title`} fallback={step.title} />
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                <SiteCopy contentKey={`home.how.${index + 1}.text`} fallback={step.body} multiline />
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
