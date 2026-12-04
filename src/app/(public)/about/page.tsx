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
import { SiteCopy } from "@/components/public/site-copy";
import { getHiddenSections, isSectionVisible } from "@/lib/services/site-content";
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

function IconList({
  items,
  columns,
  copyPrefix,
}: {
  items: { icon: LucideIcon; title: string; text: string }[];
  columns: string;
  copyPrefix?: string;
}) {
  return (
    <ul className={`grid gap-4 ${columns}`}>
      {items.map(({ icon: Icon, title, text }, index) => (
        <li key={title} className="rounded-card border border-line bg-white p-5 shadow-soft">
          <span className="flex size-10 items-center justify-center rounded-full bg-red-50 text-red-700">
            <Icon className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <h3 className="mt-4 font-sans text-base font-semibold tracking-normal text-ink">
            {copyPrefix ? <SiteCopy contentKey={`${copyPrefix}.${index + 1}.title`} fallback={title} as="span" /> : title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {copyPrefix ? (
              <SiteCopy contentKey={`${copyPrefix}.${index + 1}.text`} fallback={text} as="span" multiline />
            ) : (
              text
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default async function AboutPage() {
  const hidden = await getHiddenSections();
  const show = (id: string) => isSectionVisible(hidden, "/about", id);
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-24">
        <Container>
          <Breadcrumbs items={[{ label: "About" }]} />
          <Eyebrow>
            <SiteCopy contentKey="about.hero.eyebrow" fallback="ABOUT ZIRAH ACADEMY" />
          </Eyebrow>
          <h1 className="mt-4 max-w-3xl text-balance">
            <SiteCopy
              contentKey="about.hero.title"
              fallback="Build a stronger, smarter, and more open community."
            />
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            <SiteCopy
              contentKey="about.hero.intro"
              fallback="Zirah Academy is a learning community for cybersecurity. It brings structured programs, working mentors and a culture of support together, so that people from any starting point can build real skill."
              multiline
            />
          </p>
        </Container>
      </section>

      {/* Story */}
      <Section tone="white" aria-labelledby="about-story-title" show={show("story")}>
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
            <div>
              <Eyebrow>
                <SiteCopy contentKey="about.story.eyebrow" fallback="OUR STORY" />
              </Eyebrow>
              <h2 id="about-story-title" className="mt-4">
                <SiteCopy contentKey="about.story.title" fallback="Why the Academy exists" />
              </h2>
              <ArrowLink href="/approach" className="mt-6">
                <SiteCopy contentKey="about.story.link" fallback="See how we teach" />
              </ArrowLink>
            </div>
            <div className="max-w-2xl space-y-5 text-lg leading-relaxed text-ink-700">
              <p>
                <SiteCopy
                  contentKey="about.story.p1"
                  fallback="Cybersecurity is a broad profession: governance and risk, defence and engineering, investigation and testing. Yet many people who could do well in it never get a real way in. Guidance is scattered, practice is hard to find, and learning alone is slow."
                  multiline
                />
              </p>
              <p>
                <SiteCopy
                  contentKey="about.story.p2"
                  fallback="Zirah Academy was built to close that distance. It puts structured programs, mentors who teach what they use, and a community that helps one another into one place, so that anyone with the will to learn can become skilled, creative and independent."
                  multiline
                />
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
      <Section tone="white" aria-labelledby="about-field-title" show={show("field")}>
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
            <div>
              <Eyebrow>
                <SiteCopy contentKey="about.field.eyebrow" fallback="WHAT WE STAND FOR" />
              </Eyebrow>
              <h2 id="about-field-title" className="mt-4">
                <SiteCopy contentKey="about.field.title" fallback="A whole profession, not a single stereotype" />
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted">
                <SiteCopy
                  contentKey="about.field.intro"
                  fallback="The Academy treats cybersecurity as the broad professional field it is. Programs and mentors cover specialisms across it, so students find the work that suits them."
                  multiline
                />
              </p>
            </div>
            <IconList items={FIELD} columns="sm:grid-cols-2 lg:grid-cols-3" copyPrefix="about.field" />
          </div>
        </Container>
      </Section>

      {/* Values */}
      <Section tone="mist" aria-labelledby="about-values-title" show={show("values")}>
        <Container>
          <h2 id="about-values-title" className="max-w-2xl">
            <SiteCopy contentKey="about.values.title" fallback="Our values" />
          </h2>
          <div className="mt-10">
            <IconList items={VALUES} columns="md:grid-cols-3" copyPrefix="about.values" />
          </div>
        </Container>
      </Section>

      <ClosingCta show={show("cta")} />
      <PageBlocks page="/about" />
    </main>
  );
}
