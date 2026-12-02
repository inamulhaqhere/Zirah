import { publicAsset, fileBytes } from "@/lib/services/files";
import { notFound } from "@/lib/api/handler";

/** Anonymous read for assets explicitly marked public (tutorial covers and inline images). */
export async function GET(_req: Request, ctx: { params: Promise<Record<string, string | string[]>> }) {
  const id = (await ctx.params).id;
  if (typeof id !== "string" || !id) throw notFound("File not found.");
  const asset = await publicAsset(id);
  if (!asset.mimeType.startsWith("image/")) throw notFound("File not found.");
  const buffer = await fileBytes(asset);
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
