import { Compass, Target, Users, type LucideIcon } from "lucide-react";
import { ArrowLink, Container, Eyebrow } from "./section";

export const PHILOSOPHY: { number: string; title: string; text: string; icon: LucideIcon }[] = [
  {
    number: "01",
    title: "Discovery",
    text: "Start with curiosity. Ask better questions, challenge what is assumed and find out how things really work.",
    icon: Compass,
  },
  {
    number: "02",
    title: "Mastery",
    text: "Learn by doing. Practise, reflect on the process and keep improving until the skill holds up.",
    icon: Target,
  },
  {
    number: "03",
    title: "Belonging",
    text: "Share what you learn and make room for others to grow. Nobody improves alone.",
    icon: Users,
  },
];

/** Home "Our philosophy" section: 01 Discovery, 02 Mastery, 03 Belonging. */
export function PhilosophySection() {
  return (
    <section aria-labelledby="home-philosophy-title" className="bg-white py-20 lg:py-28">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>OUR PHILOSOPHY</Eyebrow>
            <h2 id="home-philosophy-title" className="mt-4">
              How We Learn.
            </h2>
            <p className="mt-5 max-w-sm text-lg leading-relaxed text-muted">
              A learning culture shaped by discovery, mastery and belonging.
            </p>
            <ArrowLink href="/approach" className="mt-8">
              Our learning approach
            </ArrowLink>
          </div>

          <ol className="grid gap-10 sm:grid-cols-3 sm:gap-8">
            {PHILOSOPHY.map(({ number, title, text, icon: Icon }) => (
              <li key={number} className="border-t-2 border-red pt-6">
                <p className="font-sans text-sm font-bold tabular-nums tracking-[0.18em] text-red-700">{number}</p>
                <h3 className="mt-3 font-sans text-xl font-semibold tracking-normal text-ink uppercase">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">{text}</p>
                <Icon className="mt-5 hidden size-5 text-ink-300 sm:block" strokeWidth={1.75} aria-hidden />
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
