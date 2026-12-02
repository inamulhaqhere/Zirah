import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, Clock3, Search } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { connection } from "next/server";
import { Alert, Badge, EmptyState } from "@/components/ui";
import { Container, Eyebrow } from "@/components/public/section";
import { listPublishedTutorials, publishedTutorialTags, readingMinutes, tutorialBlocks } from "@/lib/services/tutorials";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = pageMetadata({
  title: "Tutorials",
  description:
    "Practical guides from Zirah Academy mentors: setup walkthroughs, code samples and exam technique you can work through today.",
  path: "/tutorials",
});

export const instant = false;

type SearchParams = Promise<{ tag?: string; q?: string }>;

export default async function TutorialsPage({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const sp = await searchParams;
  const tag = typeof sp.tag === "string" ? sp.tag.slice(0, 30) : "";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";

  let rows: Awaited<ReturnType<typeof listPublishedTutorials>> = [];
  let tags: Awaited<ReturnType<typeof publishedTutorialTags>> = [];
  let failed = false;
  try {
    [rows, tags] = await Promise.all([listPublishedTutorials({ tag: tag || undefined, q: q || undefined }), publishedTutorialTags()]);
  } catch {
    failed = true;
  }

  const filtered = Boolean(tag || q);

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <section className="bg-mist py-16 lg:py-20">
        <Container>
          <Eyebrow>FIELD NOTES</Eyebrow>
          <h1 className="mt-4">Tutorials</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            Short, practical guides written by Zirah mentors — the setup steps, the code that finally worked, and
            the exam habits that actually earn marks.
          </p>
        </Container>
      </section>

      <section className="py-12 lg:py-16" aria-labelledby="tutorial-list-title">
        <Container>
          <h2 id="tutorial-list-title" className="sr-only">
            Published tutorials
          </h2>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <ul className="flex flex-wrap items-center gap-2" aria-label="Filter by tag">
              <li>
                <Link
                  href={q ? `/tutorials?q=${encodeURIComponent(q)}` : "/tutorials"}
                  aria-current={!tag ? "page" : undefined}
                  className={
                    tag
                      ? "inline-flex min-h-9 items-center rounded-full border border-border px-3.5 text-sm text-muted hover:border-ink-300 hover:text-text"
                      : "inline-flex min-h-9 items-center rounded-full border border-ink bg-ink px-3.5 text-sm font-medium text-white"
                  }
                >
                  All
                </Link>
              </li>
              {tags.map((entry) => (
                <li key={entry.tag}>
                  <Link
                    href={`/tutorials?tag=${encodeURIComponent(entry.tag)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                    aria-current={entry.tag === tag ? "page" : undefined}
                    className={
                      entry.tag === tag
                        ? "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ink bg-ink px-3.5 text-sm font-medium text-white"
                        : "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm text-muted hover:border-ink-300 hover:text-text"
                    }
                  >
                    {entry.tag}
                    <span className="text-xs opacity-70">{entry.count}</span>
                  </Link>
                </li>
              ))}
            </ul>

            <form action="/tutorials" className="flex w-full gap-2 lg:w-80">
              {tag ? <input type="hidden" name="tag" value={tag} /> : null}
              <label htmlFor="tutorial-search" className="sr-only">
                Search tutorials
              </label>
              <input
                id="tutorial-search"
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search tutorials"
                className="min-h-11 w-full rounded-sm border border-border bg-surface px-3 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              />
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-ink bg-ink px-4 text-sm font-medium text-white hover:bg-ink-700"
              >
                <Search className="size-4" aria-hidden />
                Search
              </button>
            </form>
          </div>

          {failed ? (
            <div className="mt-8">
              <Alert variant="danger" title="Tutorials are temporarily unavailable">
                The guides could not be loaded right now. Please try again in a few minutes.
              </Alert>
            </div>
          ) : rows.length === 0 ? (
            <div className="mt-8">
              <EmptyState
                icon={BookOpenText}
                title={filtered ? "No tutorial matches that filter" : "The first guide is being written"}
                description={
                  filtered
                    ? "Try a different tag, or clear the search to see every published guide."
                    : "Our mentors are drafting the first walkthroughs. In the meantime, the course catalogue is the fastest way to see what you would study."
                }
                action={
                  filtered ? (
                    <Link href="/tutorials" className="text-sm font-medium text-accent underline underline-offset-4">
                      Clear the filter
                    </Link>
                  ) : (
                    <Link href="/courses" className="text-sm font-medium text-accent underline underline-offset-4">
                      Browse courses
                    </Link>
                  )
                }
              />
            </div>
          ) : (
            <>
              <p className="mt-6 text-sm text-muted" role="status" aria-live="polite">
                {filtered ? `${rows.length} ${rows.length === 1 ? "guide" : "guides"} matching these filters` : `${rows.length} published ${rows.length === 1 ? "guide" : "guides"}`}
              </p>
              <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rows.map((row) => (
                  <li key={row.id}>
                    <TutorialCard
                      slug={row.slug}
                      title={row.title}
                      excerpt={row.excerpt}
                      coverAssetId={row.coverAssetId}
                      tags={row.tags}
                      division={row.division}
                      publishedAt={row.publishedAt}
                      minutes={readingMinutes(tutorialBlocks(row))}
                      authorName={row.authorName}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Container>
      </section>
    </main>
  );
}

export function TutorialCard(props: {
  slug: string;
  title: string;
  excerpt: string;
  coverAssetId: string | null;
  tags: string[];
  division: string | null;
  publishedAt: Date | null;
  minutes: number;
  authorName: string;
}) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface transition-shadow hover:shadow-lift">
      <Link href={`/tutorials/${props.slug}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40" tabIndex={-1} aria-hidden>
        {props.coverAssetId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/public/assets/${props.coverAssetId}`}
            alt=""
            loading="lazy"
            width={640}
            height={360}
            className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <div className="grid aspect-video w-full place-items-center bg-mist">
            <BookOpenText className="size-8 text-ink-300" aria-hidden />
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock3 className="size-3.5" aria-hidden />
            {props.minutes} min read
          </span>
          {props.division ? <Badge variant="neutral" size="sm">{props.division === "NATIONAL" ? "National" : "International"}</Badge> : null}
        </div>
        <h3 className="mt-2 text-lg font-semibold leading-snug text-text">
          <Link href={`/tutorials/${props.slug}`} className="hover:text-accent">
            {props.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{props.excerpt}</p>
        <div className="mt-auto pt-4 text-xs text-muted">
          {props.authorName} · {props.publishedAt ? formatDate(props.publishedAt) : ""}
        </div>
      </div>
    </article>
  );
}
