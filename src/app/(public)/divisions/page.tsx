import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { ArrowRight, BadgeCheck, Check, FileCheck, Languages, Search, Users } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { getDivisions, type PublicDivision } from "@/components/public/data";
import { ArrowLink, Container, Eyebrow, Section } from "@/components/public/section";
import { SiteCopy } from "@/components/public/site-copy";
import { PageBlocks } from "@/components/public/page-blocks";
import { getHiddenSections, isSectionVisible } from "@/lib/services/site-content";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Divisions",
  description:
    "Zirah Academy runs a National and an International Division under one administration, each with its own courses and language requirements. How cross-division enrollment works.",
  path: "/divisions",
});

const FALLBACK: Record<PublicDivision["code"], string> = {
  NATIONAL: "The home division for students in Pakistan.",
  INTERNATIONAL: "The division for students outside Pakistan.",
};

/** Steps of a cross-division enrollment request. */
const STEPS: { icon: typeof Search; title: string; text: string }[] = [
  {
    icon: Search,
    title: "Find an eligible course",
    text: "Only courses marked as open to both divisions accept cross-division requests. The catalogue shows which courses are open.",
  },
  {
    icon: Languages,
    title: "Meet the language requirement",
    text: "The course's division states the language it requires. The student submits evidence that the requirement is met with the request.",
  },
  {
    icon: Users,
    title: "Receive approval",
    text: "A mentor or authorised academic staff member of the course's division reviews the request. Approval is a decision made by a person.",
  },
  {
    icon: FileCheck,
    title: "Enroll",
    text: "Once approved, the student is enrolled in the course as a cross-division student and follows it like any other.",
  },
];

const RULES = [
  "A National student may apply to an International course only when the language requirement is met and approval is given.",
  "Mentors teach in their own division by default. Teaching across divisions needs authorisation.",
  "Each division keeps its own courses, batches and mentors, under one administration.",
];

export default async function DivisionsPage() {
  const hidden = await getHiddenSections();
  const show = (id: string) => isSectionVisible(hidden, "/divisions", id);
  const { items: divisions, available } = await getDivisions();

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-24">
        <Container>
          <Breadcrumbs items={[{ label: "Divisions" }]} />
          <Eyebrow>
            <SiteCopy contentKey="divisions.hero.eyebrow" fallback="DIVISIONS" />
          </Eyebrow>
          <h1 className="mt-4 max-w-3xl text-balance">
            <SiteCopy contentKey="divisions.hero.title" fallback="Two divisions, one Academy" />
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            <SiteCopy
              contentKey="divisions.hero.intro"
              fallback="Zirah Academy runs a National Division and an International Division. Each has its own courses, batches and language requirements, and both are part of the same community."
              multiline
            />
          </p>
        </Container>
      </section>

      <Section tone="white" aria-labelledby="divisions-list-title">
        <Container>
          <h2 id="divisions-list-title" className="sr-only">
            The divisions
          </h2>
          {!available ? (
            <p className="rounded-card border border-line bg-mist px-5 py-4 text-muted">
              Division details are temporarily unavailable. Please try again in a few minutes.
            </p>
          ) : (
            <ul className="grid gap-6 lg:grid-cols-2">
              {divisions.map((division) => (
                <DivisionCard key={division.code} division={division} />
              ))}
            </ul>
          )}
        </Container>
      </Section>

      <Section tone="mist" aria-labelledby="cross-division-title" show={show("cross")}>
        <Container>
          <Eyebrow>
            <SiteCopy contentKey="divisions.cross.eyebrow" fallback="LEARNING OPPORTUNITIES" />
          </Eyebrow>
          <h2 id="cross-division-title" className="mt-4 max-w-2xl">
            <SiteCopy contentKey="divisions.cross.title" fallback="How cross-division enrollment works" />
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            <SiteCopy
              contentKey="divisions.cross.intro"
              fallback="A student may request a course run by the other division. The request is checked against the course's language requirement and approved by academic staff before enrollment."
              multiline
            />
          </p>

          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="rounded-card border border-line bg-white p-5 shadow-soft">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-red-50 text-red-700">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="font-sans text-sm font-bold tabular-nums text-muted">Step {index + 1}</span>
                </div>
                <h3 className="mt-4 font-sans text-base font-semibold tracking-normal text-ink">
                  <SiteCopy contentKey={`divisions.step.${index + 1}.title`} fallback={title} />
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  <SiteCopy contentKey={`divisions.step.${index + 1}.text`} fallback={text} multiline />
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-10 grid gap-8 lg:grid-cols-2 lg:gap-14">
            <div className="rounded-card border border-line bg-white p-6">
              <h3 className="font-sans text-base font-semibold tracking-normal text-ink">
                <SiteCopy contentKey="divisions.rules.title" fallback="What stays the same" />
              </h3>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-700">
                {RULES.map((rule, index) => (
                  <li key={rule} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-4 shrink-0 text-red-700" strokeWidth={2} aria-hidden />
                    <SiteCopy contentKey={`divisions.rules.${index + 1}`} fallback={rule} multiline />
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-panel bg-ink p-7 text-white sm:p-8">
              <BadgeCheck className="size-6 text-red-400" strokeWidth={1.75} aria-hidden />
              <h3 className="mt-4 font-sans text-lg font-semibold tracking-normal text-white">
                <SiteCopy
                  contentKey="divisions.eligibility.title"
                  fallback="Eligibility is checked, never assumed"
                />
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                <SiteCopy
                  contentKey="divisions.eligibility.body"
                  fallback="Meeting the language requirement is necessary but not sufficient: approval by the course's division completes the request. A student is not enrolled until both are in place."
                  multiline
                />
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap gap-4">
            <ButtonLink href="/courses" size="lg" rightIcon={<ArrowRight />}>
              <SiteCopy contentKey="divisions.cta.primary" fallback="Explore all courses" />
            </ButtonLink>
            <ArrowLink href="/contact" className="self-center">
              <SiteCopy contentKey="divisions.cta.secondary" fallback="Ask about a division" />
            </ArrowLink>
          </div>
        </Container>
      </Section>
      <PageBlocks page="/divisions" />
    </main>
  );
}

function DivisionCard({ division }: { division: PublicDivision }) {
  const description = division.description?.trim() || FALLBACK[division.code];
  const languageRequirement = division.languageRequirement?.trim();

  return (
    <li className="flex h-full flex-col rounded-panel border border-line bg-white p-7 shadow-soft">
      <Eyebrow>{division.code === "NATIONAL" ? "NATIONAL DIVISION" : "INTERNATIONAL DIVISION"}</Eyebrow>
      <h3 className="mt-4 font-sans text-2xl font-semibold tracking-normal text-ink">{division.name}</h3>
      <p className="mt-3 text-base leading-relaxed text-muted">{description}</p>

      <dl className="mt-6 space-y-4 rounded-card bg-mist p-4 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 font-semibold text-ink">
            <Languages className="size-4 text-red-700" strokeWidth={1.75} aria-hidden />
            Language requirement
          </dt>
          <dd className="mt-1 leading-relaxed text-ink-700">
            {languageRequirement || "No language requirement is listed for this division."}
          </dd>
        </div>
      </dl>

      <div className="mt-auto pt-6">
        <ArrowLink href={`/courses?division=${division.code}`}>Browse {division.name} courses</ArrowLink>
      </div>
    </li>
  );
}
