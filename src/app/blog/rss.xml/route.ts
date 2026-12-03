import { listPublishedTutorials } from "@/lib/services/tutorials";
import { absoluteUrl } from "@/lib/seo";

const escape = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** RSS 2.0 feed for the blog, so readers can subscribe without an account. */
export async function GET() {
  let articles: Awaited<ReturnType<typeof listPublishedTutorials>> = [];
  try {
    articles = await listPublishedTutorials({});
  } catch {
    articles = [];
  }

  const items = articles
    .slice(0, 30)
    .map(
      (article) => `    <item>
      <title>${escape(article.title)}</title>
      <link>${absoluteUrl(`/blog/${article.slug}`)}</link>
      <guid isPermaLink="true">${absoluteUrl(`/blog/${article.slug}`)}</guid>
      <description>${escape(article.excerpt)}</description>
      ${article.publishedAt ? `<pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>` : ""}
    </item>`
    )
    .join("\n");

  const newest = articles.reduce<Date | undefined>(
    (latest, article) =>
      article.publishedAt && (!latest || article.publishedAt > latest) ? article.publishedAt : latest,
    undefined
  );
  const built = (newest ?? new Date()).toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Zirah Academy Blog</title>
    <link>${absoluteUrl("/blog")}</link>
    <atom:link href="${absoluteUrl("/blog/rss.xml")}" rel="self" type="application/rss+xml" />
    <description>Practical guides from Zirah Academy mentors.</description>
    <language>en</language>
    <lastBuildDate>${built}</lastBuildDate>
    <ttl>60</ttl>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=1800" },
  });
}
