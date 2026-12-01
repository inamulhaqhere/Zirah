import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Alert, ButtonLink, EmptyState, Skeleton } from "@/components/ui";
import { CourseCard } from "@/components/public/course-card";
import { CourseFilters } from "@/components/public/course-filters";
import { getCourseList, getDivisions } from "@/components/public/data";
import { DIVISION_LABEL, oneOf } from "@/components/public/format";
import { Container, Eyebrow } from "@/components/public/section";

export const metadata: Metadata = pageMetadata({
  title: "Courses",
  description:
    "Programs published by Zirah Academy across its National and International divisions. Filter by division, level or keyword.",
  path: "/courses",
});

const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "PROFESSIONAL"] as const;
const DIVISIONS = ["NATIONAL", "INTERNATIONAL"] as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CoursesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-20">
        <Container>
          <Eyebrow>COURSE CATALOGUE</Eyebrow>
          <h1 className="mt-4">Courses</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            Programs published by Zirah Academy across its divisions. Filter by division, level or
            keyword to find the right starting point.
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
    </main>
  );
}

async function Catalogue({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const division = oneOf(sp.division, DIVISIONS);
  const level = oneOf(sp.level, LEVELS);
  const q = typeof sp.q === "string" ? sp.q.trim() || null : null;

  const [result, divisions] = await Promise.all([getCourseList({ division, level, q }), getDivisions()]);

  const filtered = Boolean(division || level || q);
  const divisionNames = divisions.items;

  return (
    <>
      <h2 id="courses-list-title" className="sr-only">
        Published courses
      </h2>

      <CourseFilters division={division} level={level} q={q} />

      <p className="mt-6 text-sm text-muted" role="status" aria-live="polite">
        {result.available
          ? filtered
            ? `${result.items.length} ${result.items.length === 1 ? "course" : "courses"} matching these filters`
            : `${result.items.length} published ${result.items.length === 1 ? "course" : "courses"}`
          : "Course list unavailable"}
      </p>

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
