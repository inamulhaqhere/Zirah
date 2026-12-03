import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import {
  Bug,
  Fingerprint,
  HandHeart,
  Lightbulb,
  Network,
  Scale,
  SearchCheck,
  Shield,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Card, CardBody } from "@/components/ui";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { PageBlocks } from "@/components/public/page-blocks";
import { ClosingCta } from "@/components/public/closing-cta";
import { ArrowLink, Container, Eyebrow, Section } from "@/components/public/section";
import { BELIEF, MISSION, PROMISE, VISION } from "@/content/brand";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "About the Academy",
  description: VISION,
  path: "/about",
});

/** The official statements, word for word. */
const PURPOSE: { label: string; text: string }[] = [
  { label: "Vision", text: VISION },
  { label: "Belief", text: BELIEF },
  { label: "Mission", text: MISSION },
  { label: "Promise", text: PROMISE },
];

/** Cybersecurity as the broad professional field it is. */
const FIELD: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Scale, title: "Governance", text: "Policy, compliance and the rules an organisation works by." },
  { icon: Network, title: "Risk", text: "Understanding what can go wrong and deciding what to do about it." },
  { icon: Shield, title: "Defense", text: "Protecting systems, networks and the people who use them." },
  { icon: Bug, title: "Engineering", text: "Building and changing software so that it is secure by design." },
  { icon: Fingerprint, title: "Investigation", text: "Examining incidents and evidence to establish what happened." },
  { icon: SearchCheck, title: "Testing", text: "Checking systems for weaknesses in a lawful, authorised way." },
];

const VALUES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Lightbulb, title: "Think independently", text: "Question convention and reason things through for yourself." },
  { icon: Users, title: "Earn the skill", text: "Ability comes from practice: labs, assignments and feedback." },
  { icon: HandHeart, title: "Uplift others", text: "Progress is shared. Help comes from mentors and peers alike." },
];

function IconList({ items, columns }: { items: { icon: LucideIcon; title: string; text: string }[]; columns: string }) {
  return (
    <ul className={`grid gap-4 ${columns}`}>
      {items.map(({ icon: Icon, title, text }) => (
        <li key={title} className="rounded-card border border-line bg-white p-5 shadow-soft">
          <span className="flex size-10 items-center justify-center rounded-full bg-red-50 text-red-700">
            <Icon className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <h3 className="mt-4 font-sans text-base font-semibold tracking-normal text-ink">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
        </li>
      ))}
    </ul>
  );
}

export default function AboutPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-24">
        <Container>
          <Breadcrumbs items={[{ label: "About" }]} />
          <Eyebrow>ABOUT ZIRAH ACADEMY</Eyebrow>
          <h1 className="mt-4 max-w-3xl text-balance">Build a stronger, smarter, and more open community.</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            Zirah Academy is a learning community for cybersecurity. It brings structured programs,
            working mentors and a culture of support together, so that people from any starting point
            can build real skill.
          </p>
        </Container>
      </section>

      {/* Story */}
      <Section tone="white" aria-labelledby="about-story-title">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
            <div>
              <Eyebrow>OUR STORY</Eyebrow>
              <h2 id="about-story-title" className="mt-4">
                Why the Academy exists
              </h2>
              <ArrowLink href="/approach" className="mt-6">
                See how we teach
              </ArrowLink>
            </div>
            <div className="max-w-2xl space-y-5 text-lg leading-relaxed text-ink-700">
              <p>
                Cybersecurity is a broad profession: governance and risk, defence and engineering,
                investigation and testing. Yet many people who could do well in it never get a real way
                in. Guidance is scattered, practice is hard to find, and learning alone is slow.
              </p>
              <p>
                Zirah Academy was built to close that distance. It puts structured programs, mentors
                who teach what they use, and a community that helps one another into one place, so
                that anyone with the will to learn can become skilled, creative and independent.
              </p>
            </div>
          </div>
        </Container>
      </Section>

      {/* Vision, belief, mission, promise */}
      <Section tone="mist" aria-labelledby="about-purpose-title">
        <Container>
          <h2 id="about-purpose-title" className="sr-only">
            Vision, belief, mission and promise
          </h2>
          <dl className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PURPOSE.map(({ label, text }) => (
              <Card key={label} className="border-t-2 border-t-red shadow-none">
                <CardBody>
                  <dt className="font-sans text-xs font-bold tracking-[0.18em] text-red-700 uppercase">{label}</dt>
                  <dd className="mt-3 text-base leading-relaxed text-ink-700">{text}</dd>
                </CardBody>
              </Card>
            ))}
          </dl>
        </Container>
      </Section>

      {/* What the Academy stands for */}
      <Section tone="white" aria-labelledby="about-field-title">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
            <div>
              <Eyebrow>WHAT WE STAND FOR</Eyebrow>
              <h2 id="about-field-title" className="mt-4">
                A whole profession, not a single stereotype
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted">
                The Academy treats cybersecurity as the broad professional field it is. Programs and
                mentors cover specialisms across it, so students find the work that suits them.
              </p>
            </div>
            <IconList items={FIELD} columns="sm:grid-cols-2 lg:grid-cols-3" />
          </div>
        </Container>
      </Section>

      {/* Values */}
      <Section tone="mist" aria-labelledby="about-values-title">
        <Container>
          <h2 id="about-values-title" className="max-w-2xl">
            Our values
          </h2>
          <div className="mt-10">
            <IconList items={VALUES} columns="md:grid-cols-3" />
          </div>
        </Container>
      </Section>

      <ClosingCta />
      <PageBlocks page="/about" />
    </main>
  );
}
