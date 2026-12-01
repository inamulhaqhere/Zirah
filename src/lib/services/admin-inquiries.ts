// Contact inquiries received from the public site.
import type { DivisionCode, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { forbidden, notFound } from "@/lib/api/handler";
import type { SessionUser } from "@/lib/rbac/guard";
import { audit } from "@/lib/audit/index";
import { auditRequest, contains, paging, type ClientInfo, type ListQuery } from "@/lib/api/request";
import type { inquiryListShape } from "@/lib/validation/admin";
import { NOTIFICATION_TYPES, notifyMany } from "./notifications";

export type InquiryInput = { name: string; email: string; phone?: string; subject: string; message: string; divisionInterest?: "NATIONAL" | "INTERNATIONAL" };

/** Public, unauthenticated submission. Rate limiting is applied by the route. */
export async function createInquiry(input: InquiryInput): Promise<{ id: string }> {
  const row = await prisma.inquiry.create({
    data: { name: input.name, email: input.email, phone: input.phone ?? null, subject: input.subject, message: input.message, divisionInterest: input.divisionInterest ?? null },
    select: { id: true },
  });
  await notifyInquiryStaff(input);
  return { id: row.id };
}

/**
 * Rings the bell of the staff who can act on the inquiry: SUPER_ADMIN always, plus holders of
 * `inquiries.manage` (from their role or an explicit grant) inside the division the inquiry names.
 * A general inquiry names no division, so only SUPER_ADMIN hears about it — the same scope the
 * inquiry list applies.
 */
async function notifyInquiryStaff(input: InquiryInput): Promise<void> {
  const division = input.divisionInterest ?? null;
  const granted: Prisma.UserPermissionWhereInput = {
    permission: { key: "inquiries.manage" },
    OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
  };
  const managers: Prisma.UserWhereInput[] = [
    { role: { permissions: { some: { permission: { key: "inquiries.manage" } } } } },
    { extraPermissions: { some: granted } },
  ];
  const where: Prisma.UserWhereInput = {
    status: "ACTIVE",
    OR: division
      ? [
          { role: { key: "SUPER_ADMIN" } },
          ...managers.map((manager) => ({
            AND: [
              manager,
              { OR: [{ division: { code: division } }, { divisionAccess: { some: { division: { code: division } } } }] },
            ],
          })),
        ]
      : [{ role: { key: "SUPER_ADMIN" } }],
  };
  const staff = await prisma.user.findMany({ where, select: { id: true } });
  await notifyMany(
    staff.map((user) => user.id),
    {
      type: NOTIFICATION_TYPES.inquiry,
      title: "New inquiry",
      body: `${input.name}: ${input.subject}`,
      href: "/admin/inquiries",
    },
  );
}

/**
 * Division scope for inquiries. Inquiries carry a division *code*, not a division id, so the generic
 * `divisionWhere` does not apply; the reader's division ids are resolved to codes instead.
 * General inquiries (no division interest) are visible to SUPER_ADMIN only, as in the overview report.
 */
async function inquiryDivisionCodes(actor: SessionUser): Promise<DivisionCode[] | null> {
  if (actor.roleKey === "SUPER_ADMIN") return null;
  if (actor.divisionIds.length === 0) return [];
  const rows = await prisma.division.findMany({ where: { id: { in: actor.divisionIds } }, select: { code: true } });
  return rows.map((r) => r.code);
}

function inquiryScope(codes: DivisionCode[] | null): Prisma.InquiryWhereInput {
  return codes === null ? {} : { divisionInterest: { in: codes } };
}

/** Throws 403 unless the inquiry belongs to one of the actor's divisions (SUPER_ADMIN passes). */
function assertInquiryAccess(actor: SessionUser, inquiry: { divisionInterest: DivisionCode | null }, codes: DivisionCode[] | null): void {
  if (codes === null) return;
  if (!inquiry.divisionInterest || !codes.includes(inquiry.divisionInterest)) {
    throw forbidden("This inquiry belongs to a division you are not assigned to.");
  }
}

export async function listInquiries(actor: SessionUser, q: ListQuery<typeof inquiryListShape>) {
  const where: Prisma.InquiryWhereInput = {
    ...inquiryScope(await inquiryDivisionCodes(actor)),
    ...(q.status ? { status: q.status } : {}),
    ...(contains(q.q) ? { OR: [{ name: contains(q.q) }, { email: contains(q.q) }, { subject: contains(q.q) }, { message: contains(q.q) }] } : {}),
  };
  const { skip, take, page, pageSize } = paging(q);
  const [rows, total] = await Promise.all([
    prisma.inquiry.findMany({ where, include: { handledBy: { select: { id: true, firstName: true, lastName: true } } }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], skip, take }),
    prisma.inquiry.count({ where }),
  ]);
  return { data: rows, total, page, pageSize };
}

/** IN_PROGRESS/RESOLVED record the handling administrator; returning to NEW clears that trail. */
export async function updateInquiryStatus(actor: SessionUser, id: string, status: "NEW" | "IN_PROGRESS" | "RESOLVED", note: string | undefined, info: ClientInfo) {
  const before = await prisma.inquiry.findUnique({ where: { id } });
  if (!before) throw notFound("Inquiry not found.");
  assertInquiryAccess(actor, before, await inquiryDivisionCodes(actor));
  const data: Prisma.InquiryUpdateInput = { status };
  if (status === "NEW") Object.assign(data, { handledBy: { disconnect: true }, handledAt: null });
  else Object.assign(data, { handledBy: { connect: { id: actor.id } }, ...(status === "RESOLVED" ? { handledAt: new Date() } : {}) });
  const after = await prisma.$transaction(async (t) => {
    const updated = await t.inquiry.update({ where: { id }, data });
    await audit(t, {
      actor,
      action: "inquiry.status_changed",
      entityType: "inquiry",
      entityId: id,
      before: { status: before.status, handledById: before.handledById },
      after: { status: updated.status, handledById: updated.handledById, ...(note ? { note } : {}) },
      request: auditRequest(info),
    });
    return updated;
  });
  return after;
}
