// The printable résumé an applicant can keep and staff can open: built from the wizard's own answers,
// never a second form. Two doors, one shape — the applicant's resume token and a staff session.
import { createHash } from "node:crypto";
import type { ApplicationStatus, DivisionCode } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { notFound } from "@/lib/api/handler";
import { divisionScope, type SessionUser } from "@/lib/rbac/guard";
import type { EducationEntry } from "@/lib/services/admissions";

export type ResumeSheet = {
  reference: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  divisionCode: DivisionCode | null;
  courseTitle: string | null;
  status: ApplicationStatus;
  objective: string | null;
  educationSummary: string | null;
  entries: EducationEntry[];
  documentKinds: string[];
  submittedAt: string | null;
  createdAt: string;
};

const include = {
  course: { select: { title: true } },
  educationEntries: { orderBy: { position: "asc" }, select: { id: true, institute: true, qualification: true, yearFrom: true, yearTo: true, grade: true } },
  documents: { select: { kind: true } },
} as const;

type Row = NonNullable<Awaited<ReturnType<typeof findRow>>>;

function findRow(where: { reference: string } | { id: string }) {
  return prisma.application.findFirst({ where, include });
}

function toSheet(a: Row): ResumeSheet {
  return {
    reference: a.reference,
    name: [a.firstName, a.lastName].filter(Boolean).join(" ") || "Applicant",
    email: a.email,
    phone: a.phone,
    city: a.city,
    divisionCode: a.divisionCode,
    courseTitle: a.course?.title ?? null,
    status: a.status,
    objective: a.motivation,
    educationSummary: a.education,
    entries: a.educationEntries,
    documentKinds: a.documents.map((d) => d.kind),
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    createdAt: a.createdAt.toISOString(),
  };
}

export async function resumeSheetByToken(reference: string, token: string): Promise<ResumeSheet> {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const a = await prisma.application.findFirst({ where: { reference, tokenHash }, include });
  if (!a) throw notFound("That résumé link is not valid.");
  return toSheet(a);
}

export async function resumeSheetForStaff(user: SessionUser, id: string): Promise<ResumeSheet> {
  const a = await findRow({ id });
  if (!a) throw notFound("Application not found.");
  const allowed = divisionScope(user);
  const codes = allowed ? await prisma.division.findMany({ where: { id: { in: allowed } }, select: { code: true } }) : null;
  if (codes && a.divisionCode && !codes.map((c) => c.code).includes(a.divisionCode)) throw notFound("Application not found.");
  return toSheet(a);
}
