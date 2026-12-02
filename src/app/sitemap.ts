import type { MetadataRoute } from "next";
import { getCourseList } from "@/components/public/data";
import { absoluteUrl } from "@/lib/seo";

const STATIC_PATHS = ["/", "/courses", "/tutorials", "/divisions", "/about", "/approach", "/contact", "/verify"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const staticEntries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: absoluteUrl(path),
    lastModified,
    changeFrequency: path === "/courses" ? "daily" : "monthly",
    priority: path === "/" ? 1 : path === "/courses" ? 0.9 : 0.7,
  }));

  const { items: courses } = await getCourseList();
  const courseEntries: MetadataRoute.Sitemap = courses.map((course) => ({
    url: absoluteUrl(`/courses/${course.slug}`),
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticEntries, ...courseEntries];
}
