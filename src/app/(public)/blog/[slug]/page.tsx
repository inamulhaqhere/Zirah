import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpenText, Clock3 } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { connection } from "next/server";
import { Badge } from "@/components/ui";
import { Container, Eyebrow } from "@/components/public/section";
import { CopyCodeButton } from "@/components/public/copy-code-button";
import { ReadingProgress, ShareRow } from "@/components/public/site-tools";
import { Breadcrumbs } from "@/components/public/breadcrumbs";
import { JsonLd, articleJsonLd } from "@/components/public/json-ld";
import { absoluteUrl } from "@/lib/seo";
import { getPublishedTutorial, readingMinutes, tutorialBlocks, tutorialNeighbours } from "@/lib/services/tutorials";
import { formatDate } from "@/lib/client/format";

type Params = Promise<{ slug: string }>;

export const instant = false;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const tutorial = await getPublishedTutorial(slug).catch(() => null);
  if (!tutorial) return pageMetadata({ title: "Tutorial", description: "A Zirah Academy tutorial.", path: `/blog/${slug}` });
  return pageMetadata({
    title: tutorial.title,
    description: tutorial.excerpt,
    path: `/blog/${tutorial.slug}`,
  });
}

export default async function TutorialPage({ params }: { params: Params }) {
  await connection();
  const { slug } = await params;
  const tutorial = await getPublishedTutorial(slug).catch(() => null);
  if (!tutorial) notFound();

  const blocks = tutorialBlocks(tutorial);
  const minutes = readingMinutes(blocks);
  const { previous, next } = await tutorialNeighbours(tutorial);
  const headings = tutorialBlocks(tutorial)
    .filter((block): block is { type: "heading"; text: string } => block.type === "heading")
    .map((block, index) => ({ id: `section-${index + 1}`, text: block.text }));

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
      <ReadingProgress />
      <JsonLd
        data={articleJsonLd({
          headline: tutorial.title,
          description: tutorial.excerpt,
          url: absoluteUrl(`/blog/${tutorial.slug}`),
          author: tutorial.authorName,
          datePublished: tutorial.publishedAt ? tutorial.publishedAt.toISOString() : null,
          site: "ZIRAH Academy",
        })}
      />
      <div className="border-b border-border bg-mist">
        <Container className="py-4">
          <Breadcrumbs items={[{ label: "Blog", href: "/blog" }, { label: tutorial.title }]} />
          <Link href="/blog" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-text">
            <ArrowLeft className="size-4" aria-hidden />
            All articles
          </Link>
        </Container>
      </div>

      <article data-article className="pb-16">
        <Container className="max-w-3xl">
          <header className="pt-12">
            <Eyebrow>Tutorial</Eyebrow>
            <h1 className="mt-4 text-3xl leading-tight tracking-tight sm:text-4xl">{tutorial.title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-muted">{tutorial.excerpt}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
              <span className="font-medium text-text">{tutorial.authorName}</span>
              {tutorial.publishedAt ? (
                <>
                  <span aria-hidden>·</span>
                  <time dateTime={tutorial.publishedAt.toISOString()}>{formatDate(tutorial.publishedAt)}</time>
                </>
              ) : null}
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock3 className="size-4" aria-hidden />
                {minutes} min read
              </span>
              {tutorial.division ? (
                <Badge variant="neutral" size="sm">{tutorial.division === "NATIONAL" ? "National" : "International"}</Badge>
              ) : null}
            </div>
            <div className="mt-5">
              <ShareRow title={tutorial.title} path={`/blog/${tutorial.slug}`} />
            </div>
          </header>

          {headings.length > 1 ? (
            <nav aria-label="On this page" className="mt-8 rounded-lg border border-border bg-mist p-5">
              <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">On this page</p>
              <ol className="mt-3 space-y-1.5 text-sm">
                {headings.map((heading) => (
                  <li key={heading.id}>
                    <a href={`#${heading.id}`} className="text-muted underline-offset-4 hover:text-accent hover:underline">
                      {heading.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}

          {tutorial.coverAssetId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/public/assets/${tutorial.coverAssetId}`}
              alt=""
              width={1280}
              height={720}
              className="mt-8 aspect-video w-full rounded-lg border border-border object-cover"
            />
          ) : null}

          <div className="mt-10 space-y-6 text-[1.0625rem] leading-[1.75] text-text">
            {blocks.map((block, index) => {
              if (block.type === "heading") {
                const headingIndex = blocks.slice(0, index).filter((b) => b.type === "heading").length;
                return (
                  <h2 key={index} id={`section-${headingIndex + 1}`} className="!mt-10 scroll-mt-24 text-2xl leading-snug tracking-tight text-text">
                    {block.text}
                  </h2>
                );
              }
              if (block.type === "paragraph") {
                return <p key={index}>{block.text}</p>;
              }
              if (block.type === "callout") {
                return (
                  <aside key={index} className="rounded-r-sm border-l-4 border-accent bg-accent-soft/40 px-4 py-3 text-base text-text">
                    {block.text}
                  </aside>
                );
              }
              if (block.type === "list") {
                return (
                  <ul key={index} className="list-disc space-y-2 pl-6 marker:text-accent">
                    {block.items.map((item, at) => (
                      <li key={at}>{item}</li>
                    ))}
                  </ul>
                );
              }
              if (block.type === "code") {
                return (
                  <figure key={index} className="overflow-hidden rounded-lg bg-ink" aria-label={block.caption}>
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
                      <span className="text-xs font-medium uppercase tracking-wide text-white/60">{block.language}</span>
                      <CopyCodeButton code={block.code} />
                    </div>
                    <pre className="overflow-x-auto px-4 py-4 text-[13px] leading-6 text-white/90">
                      <code>{block.code}</code>
                    </pre>
                    {block.caption ? <figcaption className="border-t border-white/10 px-4 py-2 text-xs text-white/60">{block.caption}</figcaption> : null}
                  </figure>
                );
              }
              if (block.type === "image") {
                return (
                  <figure key={index} className="space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/public/assets/${block.assetId}`}
                      alt={block.alt}
                      loading="lazy"
                      className="w-full rounded-lg border border-border"
                    />
                    {block.caption ? <figcaption className="text-sm text-muted">{block.caption}</figcaption> : null}
                  </figure>
                );
              }
              return null;
            })}
          </div>

          {tutorial.tags.length ? (
            <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
              {tutorial.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    href={`/blog?tag=${encodeURIComponent(tag)}`}
                    className="inline-flex min-h-8 items-center rounded-full border border-border px-3 text-xs text-muted hover:border-ink-300 hover:text-text"
                  >
                    {tag}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <nav className="mt-12 grid gap-3 border-t border-border pt-8 sm:grid-cols-2" aria-label="More articles">
            {previous ? (
              <Link href={`/blog/${previous.slug}`} className="group rounded-lg border border-border p-4 hover:border-ink-300">
                <span className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted">
                  <ArrowLeft className="size-3.5" aria-hidden /> Previous
                </span>
                <span className="mt-1.5 block font-medium text-text group-hover:text-accent">{previous.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={`/blog/${next.slug}`} className="group rounded-lg border border-border p-4 text-right hover:border-ink-300">
                <span className="flex items-center justify-end gap-1.5 text-xs uppercase tracking-wide text-muted">
                  Next <ArrowRight className="size-3.5" aria-hidden />
                </span>
                <span className="mt-1.5 block font-medium text-text group-hover:text-accent">{next.title}</span>
              </Link>
            ) : null}
          </nav>

          <aside className="mt-10 rounded-lg border border-border bg-mist p-5 sm:flex sm:items-center sm:justify-between sm:gap-4">
            <p className="flex items-start gap-2 text-sm text-text">
              <BookOpenText className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
              Want to study this with a mentor checking your work?
            </p>
            <Link href="/courses" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-accent hover:underline sm:mt-0">
              See the courses <ArrowRight className="size-4" aria-hidden />
            </Link>
          </aside>
        </Container>
      </article>
    </main>
  );
}
