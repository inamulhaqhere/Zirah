import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { AboutSection } from "@/components/public/about-section";
import { ClosingCta } from "@/components/public/closing-cta";
import { CommunityBand } from "@/components/public/community-band";
import { FeatureStrip } from "@/components/public/feature-strip";
import { HomeHero } from "@/components/public/home-hero";
import { PhilosophySection } from "@/components/public/philosophy-section";
import { ProgramsSection } from "@/components/public/programs-section";
import { getNewestCourses } from "@/components/public/data";
import { MISSION, PROMISE } from "@/content/brand";

export const metadata: Metadata = pageMetadata({
  title: "Zirah Academy",
  description: `${PROMISE} ${MISSION}`,
  path: "/",
});

export default async function HomePage() {
  // Same result for every visitor, so the cached read can be part of the static shell.
  const newest = await getNewestCourses(4);

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <HomeHero />
      <FeatureStrip />
      <AboutSection />
      <ProgramsSection result={newest} />
      <CommunityBand />
      <PhilosophySection />
      <ClosingCta />
    </main>
  );
}
