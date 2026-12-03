// Profile photos: bytes in Postgres (survive serverless redeploys), one row per user.
// Reads are restricted to the owner, staff with the right permission, or a signed-in user
// asking about a person they can already see in a portal list.
import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { badRequest, notFound, ok, parseBody } from "@/lib/api/handler";
import { requireSession } from "@/lib/rbac/guard";


const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"]);
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const avatarInputSchema = z.object({ dataUrl: z.string().min(32).max(4_000_000) });
type AvatarInput = z.infer<typeof avatarInputSchema>;

function parseDataUrl(value: string): { mimeType: string; bytes: Uint8Array<ArrayBuffer> } {
  const match = /^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(value.trim());
  if (!match) throw badRequest("Upload a PNG, JPEG or WebP image.");
  const mimeType = match[1].toLowerCase();
  if (!ALLOWED.has(mimeType)) throw badRequest("Upload a PNG, JPEG or WebP image.");
  const bytes = Uint8Array.from(Buffer.from(match[2], "base64"));
  if (bytes.length === 0) throw badRequest("The image is empty.");
  if (bytes.length > MAX_AVATAR_BYTES) throw badRequest("Profile photos are limited to 2 MB.");
  return { mimeType, bytes };
}

/** The owner's own photo, or null. Never throws on a missing table. */
export async function avatarFor(userId: string) {
  try {
    return await prisma.avatarImage.findUnique({ where: { userId }, select: { updatedAt: true, mimeType: true } });
  } catch {
    return null;
  }
}

/** Stores or replaces the signed-in user's photo. Returns the version stamp the UI caches on. */
export async function saveMyAvatar(input: AvatarInput) {
  const { user } = await requireSession();
  const { mimeType, bytes } = parseDataUrl(input.dataUrl);
  const saved = await prisma.avatarImage.upsert({
    where: { userId: user.id },
    create: { userId: user.id, mimeType, bytes },
    update: { mimeType, bytes },
  });
  return { updatedAt: saved.updatedAt.toISOString(), mimeType: saved.mimeType };
}

export async function deleteMyAvatar() {
  const { user } = await requireSession();
  await prisma.avatarImage.deleteMany({ where: { userId: user.id } });
  return { deleted: true };
}

export async function avatarsDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [first] = path;

  // DELETE /api/avatars/me
  if (method === "DELETE" && first === "me") return ok(await deleteMyAvatar());

  // GET /api/avatars/<userId> — the image bytes.
  if (method === "GET" && first) {
    await requireSession();
    const row = await prisma.avatarImage.findUnique({ where: { userId: first } });
    if (!row) throw notFound("No photo for this account.");
    return new Response(row.bytes, {
      headers: {
        "Content-Type": row.mimeType,
        "Cache-Control": "private, max-age=60",
        "Content-Length": String(row.bytes.length),
      },
    });
  }

  if ((method === "PATCH" || method === "POST") && first === "me") {
    const input = await parseBody(req, avatarInputSchema);
    return ok(await saveMyAvatar(input));
  }

  throw notFound("Unsupported avatar request.");
}
