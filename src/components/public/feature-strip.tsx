import { Briefcase, FlaskConical, GraduationCap, Users, type LucideIcon } from "lucide-react";
import { Container } from "./section";
import { SiteCopy } from "./site-copy";

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: GraduationCap,
    title: "Expert-Led Programs",
    text: "Programs designed and guided by mentors who work in the field.",
  },
  {
    icon: FlaskConical,
    title: "Hands-On Labs",
    text: "Practice with labs and assignments, not just theory.",
  },
  {
    icon: Users,
    title: "Vibrant Community",
    text: "Learn alongside peers and mentors who want you to succeed.",
  },
  {
    icon: Briefcase,
    title: "Career Opportunities",
    text: "Guidance on portfolios and professional direction for what comes next.",
  },
];

/** Glass strip under the hero with the four things the Academy offers. */
export function FeatureStrip() {
  return (
    <Container className="relative z-10 -mt-10">
      <section aria-labelledby="features-title">
      <h2 id="features-title" className="sr-only">What Zirah Academy offers</h2>
      <ul className="zirah-glass grid gap-6 rounded-panel border px-6 py-6 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:divide-x lg:divide-line/80">
        {FEATURES.map(({ icon: Icon, title, text }, index) => (
          <li key={title} className="flex items-start gap-4 lg:px-6 lg:first:pl-0 lg:last:pr-0">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-red-100 bg-red-50 text-red-700">
              <Icon className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="font-sans text-base font-semibold tracking-normal text-ink">
                <SiteCopy contentKey={`home.features.${index + 1}.title`} fallback={title} />
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                <SiteCopy contentKey={`home.features.${index + 1}.text`} fallback={text} multiline />
              </p>
            </div>
          </li>
        ))}
      </ul>
      </section>
    </Container>
  );
}
