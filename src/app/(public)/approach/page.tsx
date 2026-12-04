import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Image from "next/image";
import { ClipboardCheck, Flag, MessagesSquare, Presentation, type LucideIcon } from "lucide-react";
import { Alert } from "@/components/ui";
import { PHILOSOPHY } from "@/components/public/philosophy-section";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { Container, Eyebrow, Section } from "@/components/public/section";
import { SiteCopy } from "@/components/public/site-copy";
import { PageBlocks } from "@/components/public/page-blocks";
import { getHiddenSections, isSectionVisible } from "@/lib/services/site-content";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Learning Approach",
  description:
    "How Zirah Academy programs run: discovery, mastery and belonging, mentor-led sessions, hands-on labs, feedback, milestones and how attendance is recorded in ZIRAH Classroom.",
  path: "/approach",
});

/** The three ideas behind every program, explained. */
const PILLARS: { title: string; lead: string; points: string[] }[] = [
  {
    title: "Discovery",
    lead: "Understand before you memorise.",
    points: [
      "Sessions start from questions and real examples, so a system makes sense before a procedure is learned.",
      "Short exercises invite students to test assumptions instead of accepting them.",
      "Mentors encourage asking why something works, and what happens when it does not.",
    ],
  },
  {
    title: "Mastery",
    lead: "Practise until it holds up.",
    points: [
      "Every program pairs explanation with hands-on labs and assignments.",
      "Quizzes and graded work show what is understood and what still needs work.",
      "Mentor feedback points to the next step, and milestones mark progress along the way.",
    ],
  },
  {
    title: "Belonging",
    lead: "Learn with others, not alone.",
    points: [
      "Students learn in a batch, with shared sessions and a common schedule.",
      "Office hours give room to ask a mentor directly.",
      "A community where people uplift one another, on purpose.",
    ],
  },
];

/** How a program runs, week to week. */
const RUNS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Presentation,
    title: "Mentor-led sessions",
    text: "Lectures and lab sessions are scheduled for each batch and run by a mentor. The timetable is in the Student Portal.",
  },
  {
    icon: ClipboardCheck,
    title: "Hands-on labs",
    text: "Labs come with objectives and a readiness checklist. Work is submitted for review, with downloadable and, where safe, browser-based exercises.",
  },
  {
    icon: MessagesSquare,
    title: "Feedback",
    text: "Assignments and quizzes are graded by mentors, who add written feedback on what went well and what to improve.",
  },
  {
    icon: Flag,
    title: "Milestones",
    text: "Checkpoints along the course show students where they stand and let mentors see early who needs support.",
  },
];

const CLASSROOM: { title: string; text: string }[] = [
  {
    title: "Scheduled sessions",
    text: "Lectures, labs and office hours appear on a student's schedule with their start and end times.",
  },
  {
    title: "Tracked presence",
    text: "During a session the system records when a student joins and leaves, how long they stay, and checks at intervals that they are still present.",
  },
  {
    title: "Attendance is calculated",
    text: "Attendance comes from verified presence across the session, not from a single join click. Part of a session is recorded as late or partial.",
  },
  {
    title: "A clear policy",
    text: "The Academy sets the minimum presence needed to be marked present and the late grace period. The policy used for a session is visible to students.",
  },
  {
    title: "Corrections are logged",
    text: "If a record is wrong, a mentor can correct it with a reason. Every change is kept in the session's history.",
  },
  {
    title: "Support, not punishment",
    text: "When attendance or results fall, a mentor reviews and reaches out. Interventions are decided by people.",
  },
];

export default async function ApproachPage() {
  const hidden = await getHiddenSections();
  const show = (id: string) => isSectionVisible(hidden, "/approach", id);
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-24">
        <Container>
          <Breadcrumbs items={[{ label: "Learning approach" }]} />
          <Eyebrow>
            <SiteCopy contentKey="approach.hero.eyebrow" fallback="LEARNING APPROACH" />
          </Eyebrow>
          <h1 className="mt-4 max-w-3xl text-balance">
            <SiteCopy contentKey="approach.hero.title" fallback="Learn by discovering. Master it by doing." />
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            <SiteCopy
              contentKey="approach.hero.intro"
              fallback="Three ideas shape every Zirah Academy program: discovery, mastery and belonging. Here is what they mean in practice, and how programs and attendance actually run."
              multiline
            />
          </p>
        </Container>
      </section>

      <Section tone="white" aria-labelledby="approach-pillars-title" show={show("pillars")}>
        <Container>
          <h2 id="approach-pillars-title" className="sr-only">
            Discovery, mastery and belonging
          </h2>
          <ol className="grid gap-6 lg:grid-cols-3">
            {PILLARS.map((pillar, index) => {
              const PillarIcon = PHILOSOPHY[index].icon;
              return (
                <li key={pillar.title} className="rounded-panel border border-line bg-white p-7 shadow-soft">
                  <div className="flex items-center gap-3">
                    <PillarIcon className="size-5 text-red-700" strokeWidth={1.75} aria-hidden />
                    <p className="font-sans text-sm font-bold tracking-[0.18em] text-red-700">
                      {PHILOSOPHY[index].number} · {pillar.title.toUpperCase()}
                    </p>
                  </div>
                  <h3 className="mt-5 font-sans text-xl font-semibold tracking-normal text-ink">
                    <SiteCopy contentKey={`approach.pillar.${index + 1}.lead`} fallback={pillar.lead} />
                  </h3>
                  <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-700">
                    {pillar.points.map((point) => (
                      <li key={point} className="flex items-start gap-3">
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-red" aria-hidden />
                        {point}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>

          <figure className="mt-10 overflow-hidden rounded-panel border border-line shadow-soft">
            <div className="relative aspect-[16/7] min-h-64">
              <Image
                src="/images/instructor-session.jpg"
                alt="A mentor leading a class in the Zirah Academy classroom, with students following along on their laptops"
                fill
                sizes="(min-width: 1280px) 1216px, 100vw"
                className="object-cover"
              />
            </div>
          </figure>
        </Container>
      </Section>

      <Section tone="mist" aria-labelledby="approach-runs-title" show={show("runs")}>
        <Container>
          <Eyebrow>
            <SiteCopy contentKey="approach.runs.eyebrow" fallback="HOW PROGRAMS RUN" />
          </Eyebrow>
          <h2 id="approach-runs-title" className="mt-4 max-w-2xl">
            <SiteCopy contentKey="approach.runs.title" fallback="From the first session to the last milestone" />
          </h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {RUNS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="rounded-card border border-line bg-white p-5 shadow-soft">
                <span className="flex size-10 items-center justify-center rounded-full bg-red-50 text-red-700">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <h3 className="mt-4 font-sans text-base font-semibold tracking-normal text-ink">
                  <SiteCopy contentKey={`approach.runs.${index + 1}.title`} fallback={title} />
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  <SiteCopy contentKey={`approach.runs.${index + 1}.text`} fallback={text} multiline />
                </p>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section tone="white" aria-labelledby="approach-classroom-title" show={show("classroom")}>
        <Container>
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
            <div>
              <Eyebrow>
                <SiteCopy contentKey="approach.classroom.eyebrow" fallback="ZIRAH CLASSROOM" />
              </Eyebrow>
              <h2 id="approach-classroom-title" className="mt-4">
                <SiteCopy
                  contentKey="approach.classroom.title"
                  fallback="How sessions and attendance are recorded"
                />
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted">
                <SiteCopy
                  contentKey="approach.classroom.intro"
                  fallback="ZIRAH Classroom is the Academy's own session and attendance system. It exists so that attendance reflects real, verified presence."
                  multiline
                />
              </p>
              <Alert
                variant="info"
                title={<SiteCopy contentKey="approach.classroom.alertTitle" fallback="About live video" />}
                className="mt-6"
              >
                <SiteCopy
                  contentKey="approach.classroom.alertBody"
                  fallback="Live audio and video are not built into the Classroom. When a session uses an external meeting service, the mentor shares the joining link with the batch in the Student Portal."
                  multiline
                />
              </Alert>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              {CLASSROOM.map(({ title, text }, index) => (
                <div key={title} className="rounded-card border border-line bg-white p-5 shadow-soft">
                  <dt className="font-sans text-base font-semibold tracking-normal text-ink">
                    <SiteCopy contentKey={`approach.classroom.${index + 1}.title`} fallback={title} as="span" />
                  </dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-muted">
                    <SiteCopy contentKey={`approach.classroom.${index + 1}.text`} fallback={text} as="span" multiline />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </Section>
      <PageBlocks page="/approach" />
    </main>
  );
}
