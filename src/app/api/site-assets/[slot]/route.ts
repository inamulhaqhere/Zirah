import { getAsset } from "@/lib/services/site-content";
/** Public read of uploaded brand artwork; falls through to the built-in mark when absent. */
export async function GET(_req: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;
  const asset = await getAsset(slot);
  if (!asset) return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=30" } });
  return new Response(asset.bytes, {
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "public, max-age=300",
      "Content-Length": String(asset.bytes.length),
    },
  });
}
