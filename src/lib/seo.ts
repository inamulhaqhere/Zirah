/**
 * Public URL and structured-data helpers for the marketing site.
 *
 * Every absolute URL is built from `NEXT_PUBLIC_APP_URL`, so moving to a custom
 * domain is an environment change (plus a redeploy), not a code change.
 */
import type { Metadata } from "next";

export const SITE_NAME = "Zirah Academy";

/** Canonical origin without a trailing slash. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "https://zirahacademy.vercel.app").replace(/\/+$/, "");
}

/** Absolute URL for a site path (`/courses` → `https://…/courses`). */
export function absoluteUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl()}${clean === "/" ? "" : clean}`;
}

/**
 * Page metadata with a canonical URL, OpenGraph and Twitter card filled in the
 * same way on every public page.
 */
export function pageMetadata(input: { title: string; description: string; path: string; feed?: string }): Metadata {
  const url = absoluteUrl(input.path);
  const shareImage = absoluteUrl("/api/site-assets/og-image");
  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical: input.path,
      ...(input.feed ? { types: { "application/rss+xml": input.feed } } : {}),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: input.title,
      description: input.description,
      url,
      images: [{ url: shareImage, width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [shareImage],
    },
  };
}

/** Organization markup, emitted once in the root layout. */
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: SITE_NAME,
    url: siteUrl(),
    logo: absoluteUrl("/brand/app-icon-512.png"),
    description:
      "Zirah Academy runs mentor-led technology programs through a National and an International Division.",
  };
}

/** Breadcrumb markup: home → … → the current page. */
export function breadcrumbJsonLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** Course markup for a published course page. */
export function courseJsonLd(course: {
  slug: string;
  title: string;
  shortDescription: string;
  price: number;
  currency: string;
  thumbnailUrl: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.shortDescription,
    url: absoluteUrl(`/courses/${course.slug}`),
    ...(course.thumbnailUrl ? { image: course.thumbnailUrl } : {}),
    provider: {
      "@type": "EducationalOrganization",
      name: SITE_NAME,
      sameAs: siteUrl(),
    },
    ...(course.price === 0
      ? { isAccessibleForFree: true }
      : {
          offers: {
            "@type": "Offer",
            price: course.price,
            priceCurrency: course.currency,
            availability: "https://schema.org/InStock",
            url: absoluteUrl(`/courses/${course.slug}`),
          },
        }),
  };
}
