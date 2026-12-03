import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { AboutSection } from "@/components/public/about-section";
import { ClosingCta } from "@/components/public/closing-cta";
import { CommunityBand } from "@/components/public/community-band";
import { FeatureStrip } from "@/components/public/feature-strip";
import { HomeHero } from "@/components/public/home-hero";
import { PhilosophySection } from "@/components/public/philosophy-section";
import { ProgramsSection } from "@/components/public/programs-section";
import { Suspense } from "react";
import { VoicesSection } from "@/components/public/voices-section";
import { StatBand, type StatBandFigure } from "@/components/public/stat-band";
import { getCourseList, getDivisions, getNewestCourses } from "@/components/public/data";
import { listPublishedTestimonials } from "@/lib/services/testimonials";
import { MISSION, PROMISE } from "@/content/brand";
import { FaqSection, HOME_FAQS } from "@/components/public/faq-section";
import { HowItWorks } from "@/components/public/how-it-works";
import { JsonLd, faqJsonLd, organizationJsonLd } from "@/components/public/json-ld";
import { absoluteUrl } from "@/lib/seo";
import { getHiddenSections, getSiteContent, isSectionVisible } from "@/lib/services/site-content";
import { PageBlocks } from "@/components/public/page-blocks";

export const metadata: Metadata = pageMetadata({
  title: "Zirah Academy",
  description: `${PROMISE} ${MISSION}`,
  path: "/",
});

export default async function HomePage() {
  // Same result for every visitor, so the cached reads can be part of the static shell.
  const [newest, courses, divisions, copy, hidden] = await Promise.all([
    getNewestCourses(4),
    getCourseList(),
    getDivisions(),
    getSiteContent(),
    getHiddenSections(),
  ]);
  const show = (section: string) => isSectionVisible(hidden, "/", section);

  // Only figures that the live catalogue can actually prove — no estimates.
  const statFigures: StatBandFigure[] = [];
  if (courses.available && courses.items.length > 0) {
    statFigures.push({ value: courses.items.length, label: "Published programmes" });
  }
  if (divisions.available && divisions.items.length > 0) {
    statFigures.push({ value: divisions.items.length, label: "Active divisions" });
  }
  if (courses.available) {
    const lessons = courses.items.reduce((total, course) => total + course.lessonCount, 0);
    if (lessons > 0) {
      statFigures.push({ value: lessons, label: "Published lessons" });
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      {show("hero") ? (
        <HomeHero
          copy={{
            eyebrow: copy["home.hero.eyebrow"],
            title: copy["home.hero.title"],
            accent: copy["home.hero.accent"],
            promise: copy["home.hero.promise"],
            primary: copy["home.hero.primary"],
            primaryHref: copy["home.hero.primaryHref"],
            secondary: copy["home.hero.secondary"],
            secondaryHref: copy["home.hero.secondaryHref"],
          }}
        />
      ) : null}
      {show("features") ? <FeatureStrip /> : null}
      <JsonLd data={organizationJsonLd(absoluteUrl("/"), "ZIRAH Academy", PROMISE)} />
      <JsonLd data={faqJsonLd(HOME_FAQS)} />
      {show("about") ? (
        <AboutSection copy={{ title: copy["home.about.title"], body: copy["home.about.body"], link: copy["home.about.link"] }} />
      ) : null}
      {show("programs") ? <ProgramsSection result={newest} /> : null}
      {show("stats") ? <StatBand figures={statFigures} /> : null}
      {show("community") ? <CommunityBand /> : null}
      {show("philosophy") ? <PhilosophySection /> : null}
      {show("voices") ? (
        <Suspense fallback={null}>
          <PublishedVoices />
        </Suspense>
      ) : null}
      {show("how") ? <HowItWorks /> : null}
      {show("faq") ? <FaqSection /> : null}
      {show("cta") ? <ClosingCta /> : null}
      <PageBlocks page="/" />
    </main>
  );
}

async function PublishedVoices() {
  const voices = await listPublishedTestimonials().catch(() => []);
  return (
    <VoicesSection
      items={voices.map((voice) => ({
        id: voice.id,
        quote: voice.quote,
        name: voice.name,
        programme: voice.programme,
        division: voice.division,
        outcome: voice.outcome,
      }))}
    />
  );
}
