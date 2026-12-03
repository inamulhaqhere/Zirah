import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Alert, ButtonLink, EmptyState, Skeleton } from "@/components/ui";
import { CourseCard } from "@/components/public/course-card";
import { CourseFilters } from "@/components/public/course-filters";
import { COURSE_SORTS, getCourseList, getDivisions } from "@/components/public/data";
import { DIVISION_LABEL, oneOf } from "@/components/public/format";
import { Container, Eyebrow } from "@/components/public/section";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { getSiteContent } from "@/lib/services/site-content";
import { PageBlocks } from "@/components/public/page-blocks";
import { EditableText } from "@/components/public/visual-editor";

export const instant = false;

export const metadata: Metadata = pageMetadata({
  title: "Courses",
  description:
    "Programs published by Zirah Academy across its National and International divisions. Filter by division, level or keyword.",
  path: "/courses",
});

const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "PROFESSIONAL"] as const;
const LEVEL_LABEL: Record<string, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  PROFESSIONAL: "Professional",
};
const DIVISIONS = ["NATIONAL", "INTERNATIONAL"] as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function CoursesPage({ searchParams }: { searchParams: SearchParams }) {
  const copy = await getSiteContent();
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-20">
        <Container>
          <Breadcrumbs items={[{ label: "Courses" }]} />
          <Eyebrow>
            <EditableText contentKey="courses.eyebrow" fallback={copy["courses.eyebrow"]} label="Courses eyebrow" />
          </Eyebrow>
          <EditableText contentKey="courses.title" fallback={copy["courses.title"]} as="h1" className="mt-4" label="Courses heading" />
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            <EditableText contentKey="courses.intro" fallback={copy["courses.intro"]} as="span" multiline label="Courses introduction" />
          </p>
        </Container>
      </section>

      <section aria-labelledby="courses-list-title" className="py-12 lg:py-16">
        <Container>
          {/* Reads the URL and the catalogue, so it streams in on its own. */}
          <Suspense fallback={<CatalogueSkeleton />}>
            <Catalogue searchParams={searchParams} />
          </Suspense>
        </Container>
      </section>
      <PageBlocks page="/courses" />
    </main>
  );
}

async function Catalogue({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const division = oneOf(sp.division, DIVISIONS);
  const level = oneOf(sp.level, LEVELS);
  const q = typeof sp.q === "string" ? sp.q.trim() || null : null;
  const sort = oneOf(sp.sort, COURSE_SORTS);

  const [result, divisions] = await Promise.all([getCourseList({ division, level, q, sort }), getDivisions()]);

  const filtered = Boolean(division || level || q);
  const divisionNames = divisions.items;

  /** Same catalogue, one filter changed — every chip keeps the rest of the URL. */
  const catalogueHref = (patch: Record<string, string | null>) => {
    const next = { division, level, q, sort, ...patch };
    const search = new URLSearchParams();
    if (next.division) search.set("division", next.division);
    if (next.level) search.set("level", next.level);
    if (next.q) search.set("q", next.q);
    if (next.sort && next.sort !== COURSE_SORTS[0]) search.set("sort", next.sort);
    const query = search.toString();
    return query ? `/courses?${query}` : "/courses";
  };

  return (
    <>
      <h2 id="courses-list-title" className="sr-only">
        Published courses
      </h2>

      <CourseFilters division={division} level={level} q={q} sort={sort} />

      <p className="mt-6 text-sm text-muted" role="status" aria-live="polite">
        {result.available
          ? filtered
            ? `${result.items.length} ${result.items.length === 1 ? "course" : "courses"} matching these filters`
            : `${result.items.length} published ${result.items.length === 1 ? "course" : "courses"}`
          : "Course list unavailable"}
      </p>

      {filtered ? (
        <ul className="mt-3 flex flex-wrap items-center gap-2" aria-label="Applied filters">
          {q ? <AppliedChip label={`“${q}”`} href={catalogueHref({ q: null })} /> : null}
          {level ? <AppliedChip label={LEVEL_LABEL[level] ?? level} href={catalogueHref({ level: null })} /> : null}
          {division ? (
            <AppliedChip
              label={divisionNames.find((row) => row.code === division)?.name || DIVISION_LABEL[division as keyof typeof DIVISION_LABEL] || division}
              href={catalogueHref({ division: null })}
            />
          ) : null}
          <li>
            <Link href="/courses" className="text-xs font-medium text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-red">
              Clear all
            </Link>
          </li>
        </ul>
      ) : null}

      <div className="mt-4">
        {!result.available ? (
          <Alert variant="danger" title="The catalogue is temporarily unavailable">
            Course listings cannot be loaded right now. Please try again in a few minutes.
          </Alert>
        ) : result.items.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={BookOpen}
              title="No courses match these filters"
              description="No published course matches the keyword, level or division you selected. Try a broader search."
              action={
                <ButtonLink href="/courses" variant="secondary">
                  Clear filters
                </ButtonLink>
              }
            />
          ) : (
            <EmptyState
              icon={BookOpen}
              title="No courses have been published yet"
              description="New programs will be listed here as soon as they are published."
              action={
                <ButtonLink href="/contact" variant="secondary">
                  Ask about upcoming programs
                </ButtonLink>
              }
            />
          )
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {result.items.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {divisionNames.length > 0 && (
        <p className="mt-10 text-sm leading-relaxed text-muted">
          Looking for a specific division?{" "}
          {divisionNames.map((divisionRow, index) => (
            <span key={divisionRow.code}>
              {index > 0 && " · "}
              <Link
                href={`/courses?division=${divisionRow.code}`}
                className="font-semibold text-ink-700 underline decoration-red decoration-2 underline-offset-[6px] hover:text-red"
              >
                {divisionRow.name || DIVISION_LABEL[divisionRow.code]}
              </Link>
            </span>
          ))}
        </p>
      )}
    </>
  );
}

function AppliedChip({ label, href }: { label: string; href: string }) {
  return (
    <li>
      <Link
        href={href}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ink-300 bg-white px-3 text-xs font-medium text-ink-700 transition-colors hover:border-red hover:text-red"
        aria-label={`Remove filter ${label}`}
      >
        {label}
        <span aria-hidden className="text-sm leading-none">×</span>
      </Link>
    </li>
  );
}

function CatalogueSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-9 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-80 rounded-card" />
        ))}
      </div>
    </div>
  );
}
