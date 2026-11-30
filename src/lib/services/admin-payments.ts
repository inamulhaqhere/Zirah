// Payment records (read-only list). Recording a payment lives in the enrollment/payment service.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { forbidden } from "@/lib/api/handler";
import { divisionWhere, type SessionUser } from "@/lib/rbac/guard";
import { contains, omit, paging, type ListQuery } from "@/lib/api/request";
import type { paymentListShape } from "@/lib/validation/admin";

export async function listPayments(actor: SessionUser, q: ListQuery<typeof paymentListShape>) {
  if (q.divisionId && actor.roleKey !== "SUPER_ADMIN" && !actor.divisionIds.includes(q.divisionId)) throw forbidden("This division is outside your scope.");
  // Payments are scoped through the enrollment's division.
  const enrollment: Prisma.EnrollmentWhereInput = q.divisionId ? { divisionId: q.divisionId } : divisionWhere(actor);
  const where: Prisma.PaymentRecordWhereInput = {
    enrollment,
    ...(q.status ? { status: q.status } : {}),
    ...(contains(q.q) ? { OR: [{ providerReference: contains(q.q) }, { notes: contains(q.q) }, { student: { email: contains(q.q) } }, { student: { firstName: contains(q.q) } }, { student: { lastName: contains(q.q) } }] } : {}),
  };
  const { skip, take, page, pageSize } = paging(q);
  const [rows, total] = await Promise.all([
    prisma.paymentRecord.findMany({
      where,
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
        enrollment: { include: { course: { select: { id: true, code: true, title: true } }, division: { select: { id: true, code: true, name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.paymentRecord.count({ where }),
  ]);
  const data = rows.map((p) => ({
    ...omit(p, ["studentId", "recordedById", "student", "recordedBy", "enrollment"]),
    amount: Number(p.amount),
    student: p.student,
    enrollment: { id: p.enrollment.id, status: p.enrollment.status, course: p.enrollment.course, division: p.enrollment.division },
    recordedBy: p.recordedBy,
  }));
  return { data, total, page, pageSize };
}
