import { Suspense } from "react";
import { AboutSection } from "./about-section";
import { ClosingCta } from "./closing-cta";
import { CommunityBand } from "./community-band";
import { FeatureStrip } from "./feature-strip";
import { HomeHero } from "./home-hero";
import { PhilosophySection } from "./philosophy-section";
import { ProgramsSection } from "./programs-section";
import { VoicesSection } from "./voices-section";
import { StatBand, type StatBandFigure } from "./stat-band";
import { FaqSection } from "./faq-section";
import { HowItWorks } from "./how-it-works";
import { JsonLd, faqJsonLd, organizationJsonLd } from "./json-ld";
import { HOME_FAQS } from "./faq-section";
import { PageBlocks } from "./page-blocks";
import { getCourseList, getDivisions, getNewestCourses } from "./data";
import { PROMISE } from "@/content/brand";
import { absoluteUrl } from "@/lib/seo";
import { isSectionVisible, type SiteContent } from "@/lib/services/site-content";
import { listPublishedTestimonials } from "@/lib/services/testimonials";

/**
 * The home page body, shared by `/` and the draft preview at `/preview`.
 * `copy` is whatever set of strings the caller wants rendered: published for visitors,
 * published plus drafts for the preview. Section visibility comes in as `hidden`.
 */
export async function HomeComposition({ copy, hidden }: { copy: SiteContent; hidden: Set<string> }) {
  const [newest, courses, divisions] = await Promise.all([getNewestCourses(4), getCourseList(), getDivisions()]);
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
    <>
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
    </>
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
