import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { HomeComposition } from "@/components/public/home-composition";
import { MISSION, PROMISE } from "@/content/brand";
import { getHiddenSections, getSiteContent } from "@/lib/services/site-content";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Zirah Academy",
  description: `${PROMISE} ${MISSION}`,
  path: "/",
});

export default async function HomePage() {
  // Same result for every visitor, so the cached reads can be part of the static shell.
  const [copy, hidden] = await Promise.all([getSiteContent(), getHiddenSections()]);

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <HomeComposition copy={copy} hidden={hidden} />
    </main>
  );
}
