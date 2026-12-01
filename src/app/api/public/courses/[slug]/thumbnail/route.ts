import { NextResponse } from "next/server";
import { getCourseThumbnail } from "@/lib/services/course-images";

// Public cover image of a published course. Long-lived cache; the URL carries a version query when it changes.
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const image = await getCourseThumbnail(slug);
  if (!image) return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
  return new NextResponse(new Uint8Array(image.bytes), {
    headers: {
      "content-type": image.mimeType,
      "content-length": String(image.bytes.length),
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      etag: `"${image.etag}"`,
    },
  });
}
