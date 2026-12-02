// Protected file storage: bytes live in Postgres (like course covers) so uploads survive redeploys on
// serverless hosting, and every download is authorized per request.
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import type { EnrollmentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { requireSession, assertDivisionAccess, hasPermission } from "@/lib/rbac/guard";
import { ok, notFound, badRequest, forbidden } from "@/lib/api/handler";
import type { SessionUser } from "@/lib/auth/session";

// Legacy assets uploaded before bytes moved into Postgres still point at a path under this directory.
const LEGACY_ROOT = path.join(process.cwd(), "storage");
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set([
  "application/pdf", "image/png", "image/jpeg", "image/webp", "text/plain", "text/markdown", "text/csv",
  "application/zip", "application/x-zip-compressed",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export type UploadInput = { name: string; type: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> };

const ACTIVE_ENROLLMENT_STATUSES: EnrollmentStatus[] = ["ACTIVE", "APPROVED", "COMPLETED"];

/** Validates and stores one upload. The bytes go into the FileAsset row, never onto the local disk. */
export async function storeUpload(
  owner: { id: string; divisionId?: string | null },
  category: string,
  file: UploadInput,
  options: { isPublic?: boolean } = {},
) {
  if (file.size > MAX_UPLOAD_BYTES) throw badRequest("Files are limited to 10 MB.");
  if (!ALLOWED.has(file.type)) throw badRequest("This file type is not allowed.");
  const cleanCategory = category.replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "general";
  const buffer = Buffer.from(await file.arrayBuffer());
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "upload.bin";
  const fileKey = `${cleanCategory}/${randomBytes(12).toString("hex")}-${safeName}`;
  return prisma.fileAsset.create({
    data: {
      ownerId: owner.id, divisionId: owner.divisionId ?? null, category: cleanCategory, fileKey,
      fileName: file.name.slice(0, 255), mimeType: file.type, sizeBytes: buffer.length,
      sha256: createHash("sha256").update(buffer).digest("hex"), bytes: buffer,
      isPublic: options.isPublic === true,
    },
  });
}

/** One openly readable asset (tutorial covers and inline images). */
export async function publicAsset(id: string) {
  const asset = await prisma.fileAsset.findFirst({ where: { id, isPublic: true } });
  if (!asset) throw notFound("File not found.");
  return asset;
}

/** The stored bytes for one asset, with a disk fallback for rows uploaded before the move to Postgres. */
export async function fileBytes(asset: { bytes: Uint8Array | null; fileKey: string }): Promise<Buffer> {
  if (asset.bytes) return Buffer.from(asset.bytes);
  const target = path.resolve(path.join(LEGACY_ROOT, asset.fileKey));
  if (!target.startsWith(path.resolve(LEGACY_ROOT))) throw notFound("File not found.");
  try {
    return await readFile(target);
  } catch {
    throw notFound("The stored file is no longer available.");
  }
}

export async function filesDispatch(method: string, req: NextRequest, pathParts: string[]): Promise<Response> {
  if (method === "POST" && pathParts.length === 0) {
    const { user } = await requireSession();
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw badRequest("Attach a file.");
    if (file.size > MAX_UPLOAD_BYTES) throw badRequest("Files are limited to 10 MB.");
    const asset = await storeUpload(user, String(form.get("category") ?? "general"), file, {
      isPublic: form.get("public") === "true" && hasPermission(user, "settings.manage"),
    });
    return ok({ id: asset.id, fileName: asset.fileName, sizeBytes: asset.sizeBytes, mimeType: asset.mimeType, category: asset.category }, 201);
  }

  if (method === "GET" && pathParts.length === 1) {
    const { user } = await requireSession();
    const asset = await prisma.fileAsset.findUnique({ where: { id: pathParts[0] } });
    if (!asset) throw notFound("File not found.");
    if (!(await canDownload(user, asset))) throw forbidden("You do not have access to this file.");
    const buffer = await fileBytes(asset);
    const inline = asset.mimeType.startsWith("image/") || asset.mimeType === "application/pdf";
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${asset.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  throw notFound("Unknown file endpoint.");
}

async function canDownload(user: SessionUser, asset: { ownerId: string; divisionId: string | null; id: string }): Promise<boolean> {
  if (asset.ownerId === user.id || user.roleKey === "SUPER_ADMIN") return true;
  if (user.roleKey === "ACADEMIC_MANAGER") {
    assertDivisionAccess(user, asset.divisionId);
    return true;
  }
  if (user.roleKey === "MENTOR") {
    const linked = await prisma.resource.findFirst({
      where: { fileAssetId: asset.id, course: { batches: { some: { mentors: { some: { mentorId: user.id } } } } } },
      select: { id: true },
    });
    return !!linked;
  }
  if (user.roleKey === "STUDENT") {
    const activeEnrollment = { some: { studentId: user.id, status: { in: ACTIVE_ENROLLMENT_STATUSES } } };
    const [resource, lab] = await Promise.all([
      prisma.resource.findFirst({ where: { fileAssetId: asset.id, course: { enrollments: activeEnrollment } }, select: { id: true } }),
      prisma.lab.findFirst({ where: { fileAssetId: asset.id, course: { enrollments: activeEnrollment } }, select: { id: true } }),
    ]);
    return !!(resource || lab);
  }
  return false;
}
