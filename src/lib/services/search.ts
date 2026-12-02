// Record search for the portal command palette. Every group is permission- and division-scoped.
import { prisma } from "@/lib/db/client";
import { divisionScope, hasPermission, type SessionUser } from "@/lib/rbac/guard";

export interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export interface SearchGroup {
  id: string;
  label: string;
  items: SearchHit[];
}

const LIMIT = 4;

function like(value: string) {
  return { contains: value, mode: "insensitive" as const };
}

/**
 * Finds students, courses, payments and certificates by name, code or reference.
 * A student sees nothing here: their portal navigation is short enough to read.
 */
export async function searchRecords(user: SessionUser, rawQuery: string): Promise<{ q: string; groups: SearchGroup[] }> {
  const q = rawQuery.trim().slice(0, 80);
  if (q.length < 2 || user.roleKey === "STUDENT") return { q, groups: [] };

  const mentorView = user.roleKey === "MENTOR" || user.roleKey === "ACADEMIC_MANAGER";
  const scope = divisionScope(user);
  const studentHref = (id: string) => (mentorView ? `/portal/mentor/students/${id}` : `/admin/students/${id}`);
  const courseHref = (id: string) => (mentorView ? "/portal/mentor/courses" : `/admin/courses/${id}`);

  const [students, courses, payments, certificates] = await Promise.all([
    hasPermission(user, "students.view") || mentorView
      ? prisma.user.findMany({
          where: {
            role: { key: "STUDENT" },
            OR: [{ firstName: like(q) }, { lastName: like(q) }, { email: like(q) }],
            ...(scope ? { divisionId: { in: scope } } : {}),
          },
          select: { id: true, firstName: true, lastName: true, email: true },
          take: LIMIT,
          orderBy: { firstName: "asc" },
        })
      : Promise.resolve([]),
    hasPermission(user, "courses.view") || mentorView
      ? prisma.course.findMany({
          where: { OR: [{ title: like(q) }, { code: like(q) }], ...(scope ? { divisionId: { in: scope } } : {}) },
          select: { id: true, title: true, code: true },
          take: LIMIT,
          orderBy: { title: "asc" },
        })
      : Promise.resolve([]),
    hasPermission(user, "payments.record")
      ? prisma.paymentRecord.findMany({
          where: {
            OR: [
              { providerReference: like(q) },
              { student: { firstName: like(q) } },
              { student: { lastName: like(q) } },
            ],
            ...(scope ? { enrollment: { divisionId: { in: scope } } } : {}),
          },
          select: {
            id: true,
            amount: true,
            currency: true,
            status: true,
            providerReference: true,
            student: { select: { firstName: true, lastName: true } },
          },
          take: LIMIT,
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    hasPermission(user, "certificates.view")
      ? prisma.certificate.findMany({
          where: { OR: [{ certificateId: like(q) }, { studentName: like(q) }, { courseTitle: like(q) }], ...(scope ? { divisionId: { in: scope } } : {}) },
          select: { id: true, certificateId: true, studentName: true, courseTitle: true, status: true },
          take: LIMIT,
          orderBy: { issueDate: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const groups: SearchGroup[] = [
    {
      id: "students",
      label: "Students",
      items: students.map((row) => ({
        id: row.id,
        title: `${row.firstName} ${row.lastName}`,
        subtitle: row.email,
        href: studentHref(row.id),
      })),
    },
    {
      id: "courses",
      label: "Courses",
      items: courses.map((row) => ({ id: row.id, title: row.title, subtitle: row.code, href: courseHref(row.id) })),
    },
    {
      id: "payments",
      label: "Payments",
      items: payments.map((row) => ({
        id: row.id,
        title: `${row.student.firstName} ${row.student.lastName} — ${row.currency} ${Number(row.amount).toLocaleString()}`,
        subtitle: `${row.status}${row.providerReference ? ` · ${row.providerReference}` : ""}`,
        href: mentorView ? "/portal/mentor/students" : `/admin/payments?q=${encodeURIComponent(row.providerReference ?? row.student.lastName)}`,
      })),
    },
    {
      id: "certificates",
      label: "Certificates",
      items: certificates.map((row) => ({
        id: row.id,
        title: row.studentName,
        subtitle: `${row.certificateId} · ${row.courseTitle}${row.status === "REVOKED" ? " · revoked" : ""}`,
        href: mentorView ? "/portal/mentor/students" : "/admin/certificates",
      })),
    },
  ].filter((group) => group.items.length > 0);

  return { q, groups };
}
