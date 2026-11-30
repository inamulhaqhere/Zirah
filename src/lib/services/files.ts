// Protected file storage: files live outside the public directory and are authorized per download.
import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireSession, assertDivisionAccess } from "@/lib/rbac/guard";
import { ok, notFound, badRequest, forbidden } from "@/lib/api/handler";
import type { SessionUser } from "@/lib/auth/session";

const ROOT = path.join(process.cwd(), "storage");
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set([
  "application/pdf", "image/png", "image/jpeg", "image/webp", "text/plain", "text/markdown", "text/csv",
  "application/zip", "application/x-zip-compressed",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export async function filesDispatch(method: string, req: NextRequest, pathParts: string[]): Promise<Response> {
  if (method === "POST" && pathParts.length === 0) {
    const { user } = await requireSession();
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw badRequest("Attach a file.");
    if (file.size > MAX_BYTES) throw badRequest("Files are limited to 10 MB.");
    if (!ALLOWED.has(file.type)) throw badRequest("This file type is not allowed.");
    const category = String(form.get("category") ?? "general").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "general";
    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "upload.bin";
    const fileKey = `${category}/${randomBytes(12).toString("hex")}-${safeName}`;
    const target = path.join(ROOT, fileKey);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, buffer);
    const asset = await prisma.fileAsset.create({
      data: {
        ownerId: user.id, divisionId: user.divisionId ?? null, category, fileKey,
        fileName: file.name.slice(0, 255), mimeType: file.type, sizeBytes: file.size,
        sha256: createHash("sha256").update(buffer).digest("hex"),
      },
    });
    return ok({ id: asset.id, fileName: asset.fileName, sizeBytes: asset.sizeBytes, mimeType: asset.mimeType, category }, 201);
  }

  if (method === "GET" && pathParts.length === 1) {
    const { user } = await requireSession();
    const asset = await prisma.fileAsset.findUnique({ where: { id: pathParts[0] } });
    if (!asset) throw notFound("File not found.");
    if (!(await canDownload(user, asset))) throw forbidden("You do not have access to this file.");
    const target = path.join(ROOT, asset.fileKey);
    if (!path.resolve(target).startsWith(path.resolve(ROOT))) throw notFound("File not found.");
    let buffer: Buffer;
    try {
      buffer = await readFile(target);
    } catch {
      throw notFound("The stored file is no longer available.");
    }
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `${asset.mimeType.startsWith("image/") || asset.mimeType === "application/pdf" ? "inline" : "attachment"}; filename="${asset.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  throw notFound("Unknown file endpoint.");
}

async function canDownload(user: SessionUser, asset: { ownerId: string; divisionId: string | null; id: string }): Promise<boolean> {
  if (asset.ownerId === user.id || user.roleKey === "SUPER_ADMIN") return true;
  if (["SUPER_ADMIN", "ACADEMIC_MANAGER"].includes(user.roleKey)) {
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
    const accessible = await prisma.resource.findFirst({
      where: {
        fileAssetId: asset.id,
        course: { enrollments: { some: { studentId: user.id, status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } } } },
      },
      select: { id: true },
    });
    if (accessible) return true;
    const lab = await prisma.lab.findFirst({
      where: { fileAssetId: asset.id, course: { enrollments: { some: { studentId: user.id, status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } } } } },
      select: { id: true },
    });
    return !!lab;
  }
  return false;
}
