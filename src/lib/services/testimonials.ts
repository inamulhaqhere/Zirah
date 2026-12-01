// Student and alumni testimonials entered by staff in the admin console. The public site reads only published rows.
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { notFound } from "@/lib/api/handler";
import type { SessionUser } from "@/lib/rbac/guard";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import type { testimonialCreateSchema, testimonialUpdateSchema } from "@/lib/validation/admin";

type CreateInput = z.infer<typeof testimonialCreateSchema>;
type UpdateInput = z.infer<typeof testimonialUpdateSchema>;

/** Every testimonial, newest first, for the admin console. */
export async function listTestimonials() {
  return prisma.testimonial.findMany({ orderBy: { createdAt: "desc" } });
}

/** Published testimonials in the order the owner chose, newest first within the same position. */
export async function listPublishedTestimonials() {
  return prisma.testimonial.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}

export async function createTestimonial(actor: SessionUser, input: CreateInput, info: ClientInfo) {
  return prisma.$transaction(async (t) => {
    const created = await t.testimonial.create({ data: { ...input, createdBy: actor.id } });
    await audit(t, {
      actor,
      action: "testimonial.created",
      entityType: "testimonial",
      entityId: created.id,
      after: sanitizeSnapshot(created),
      request: auditRequest(info),
    });
    return created;
  });
}

export async function updateTestimonial(actor: SessionUser, id: string, input: UpdateInput, info: ClientInfo) {
  const before = await prisma.testimonial.findUnique({ where: { id } });
  if (!before) throw notFound("Testimonial not found.");

  return prisma.$transaction(async (t) => {
    const updated = await t.testimonial.update({ where: { id }, data: input });
    await audit(t, {
      actor,
      action: "testimonial.updated",
      entityType: "testimonial",
      entityId: id,
      before: sanitizeSnapshot(before),
      after: sanitizeSnapshot(updated),
      request: auditRequest(info),
    });
    return updated;
  });
}

export async function deleteTestimonial(actor: SessionUser, id: string, info: ClientInfo) {
  const before = await prisma.testimonial.findUnique({ where: { id } });
  if (!before) throw notFound("Testimonial not found.");

  await prisma.$transaction(async (t) => {
    await t.testimonial.delete({ where: { id } });
    await audit(t, {
      actor,
      action: "testimonial.deleted",
      entityType: "testimonial",
      entityId: id,
      before: sanitizeSnapshot(before),
      request: auditRequest(info),
    });
  });
}
