/** Structured data (schema.org JSON-LD). Search engines read it; it adds nothing visual. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll("<", "\\u003c") }} />;
}

export function organizationJsonLd(siteUrl: string, name: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name,
    url: siteUrl,
    description,
    sameAs: [],
  };
}

export function courseJsonLd(input: { name: string; description: string; url: string; provider: string; division?: string | null }) {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: input.name,
    description: input.description,
    url: input.url,
    provider: { "@type": "EducationalOrganization", name: input.provider, sameAs: new URL(input.url).origin },
    ...(input.division ? { educationalProgramMode: input.division } : {}),
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "blended" },
  };
}

export function articleJsonLd(input: { headline: string; description: string; url: string; author?: string | null; datePublished?: string | null; site: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: input.headline,
    description: input.description,
    url: input.url,
    mainEntityOfPage: input.url,
    author: input.author ? { "@type": "Person", name: input.author } : { "@type": "Organization", name: input.site },
    publisher: { "@type": "Organization", name: input.site },
    ...(input.datePublished ? { datePublished: input.datePublished } : {}),
  };
}

export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}
