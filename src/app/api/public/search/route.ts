import { ok, withApi } from "@/lib/api/handler";
import { listPublishedCourses } from "@/lib/services/public-courses";
import { listPublishedTutorials } from "@/lib/services/tutorials";

type Hit = { type: "course" | "article"; title: string; href: string; note: string };

/** Site search: courses and published articles, matched on title, excerpt and tags. */
export const GET = withApi(async (req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2) return ok({ query: q, hits: [] as Hit[] });

  const [courses, articles] = await Promise.all([
    listPublishedCourses({ page: 1, pageSize: 60 }).catch(() => null),
    listPublishedTutorials({ q }).catch(() => []),
  ]);

  const needle = q.toLowerCase();
  const hits: Hit[] = [];

  for (const course of courses?.data ?? []) {
    const haystack = `${course.title} ${course.code} ${course.shortDescription} ${course.level}`.toLowerCase();
    if (haystack.includes(needle)) {
      hits.push({ type: "course", title: course.title, href: `/courses/${course.slug}`, note: course.level === "BEGINNER" ? "Foundation programme" : "Programme" });
    }
  }

  for (const article of articles) {
    const haystack = `${article.title} ${article.excerpt} ${article.tags.join(" ")}`.toLowerCase();
    if (haystack.includes(needle)) {
      hits.push({ type: "article", title: article.title, href: `/blog/${article.slug}`, note: "Article" });
    }
  }

  return ok({ query: q, hits: hits.slice(0, 8) });
});
