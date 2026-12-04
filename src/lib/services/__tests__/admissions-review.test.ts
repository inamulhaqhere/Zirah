// Staff side of the document checklist, against the real database: a review stamp that names the
// reviewer, and the queue's "missing documents" filter, which has to agree with the applicant's slots.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createFixtureUser, removeFixtureUsers, type FixtureUser } from "@/test/fixtures";
import {
  addApplicationDocument,
  applicationDetail,
  listApplications,
  setDocumentReview,
  startApplication,
} from "@/lib/services/admissions";
import { documentProgress } from "@/lib/apply-document-slots";

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const email = `review-test-${stamp}@example.test`;
let fixture: FixtureUser;
let token = "";
let applicationId = "";
let documentId = "";

const pdf = () => new Uint8Array(Buffer.from("%PDF-1.4\nreview\n"));

beforeAll(async () => {
  fixture = await createFixtureUser(prisma, { email: `review-staff-${stamp}@example.test`, role: "SUPER_ADMIN" });
  const started = await startApplication({
    firstName: "Review",
    lastName: "Test",
    email,
    divisionCode: "NATIONAL",
    sessionKey: `review-${stamp}`,
  });
  token = started.token;
  const app = await prisma.application.findUniqueOrThrow({ where: { reference: started.reference } });
  applicationId = app.id;
  const doc = await addApplicationDocument({ token, kind: "RESUME", fileName: "cv.pdf", mimeType: "application/pdf", bytes: pdf() });
  documentId = doc.id;
});

afterAll(async () => {
  await prisma.application.deleteMany({ where: { email } });
  await removeFixtureUsers(prisma, [fixture.row.id]);
  await prisma.$disconnect();
});

describe("staff document review", () => {
  it("stamps who checked a file and clears the stamp on undo", async () => {
    const checked = await setDocumentReview({ user: fixture.user, applicationId, documentId, checked: true, note: "Reads clearly" });
    expect(checked.reviewedAt).not.toBeNull();
    expect(checked.reviewedByName).toBe("Test Fixture");
    expect(checked.reviewNote).toBe("Reads clearly");

    const detail = await applicationDetail(fixture.user, applicationId);
    expect(detail.documents[0].reviewedByName).toBe("Test Fixture");

    const undone = await setDocumentReview({ user: fixture.user, applicationId, documentId, checked: false });
    expect(undone.reviewedAt).toBeNull();
    expect(undone.reviewedByName).toBeNull();
    expect(undone.reviewNote).toBeNull();
  });

  it("refuses a file that belongs to another application", async () => {
    const other = await startApplication({
      firstName: "Other",
      lastName: "Applicant",
      email: `other-${stamp}@example.test`,
      divisionCode: "NATIONAL",
      sessionKey: `other-${stamp}`,
    });
    const otherApp = await prisma.application.findUniqueOrThrow({ where: { reference: other.reference } });
    await expect(
      setDocumentReview({ user: fixture.user, applicationId: otherApp.id, documentId, checked: true }),
    ).rejects.toMatchObject({ status: 404 });
    await prisma.application.deleteMany({ where: { email: `other-${stamp}@example.test` } });
  });

  it("counts the application as incomplete until photo, résumé and a certificate are all on file", async () => {
    const incomplete = await listApplications(fixture.user, { status: "DRAFT", docs: "incomplete", q: email, pageSize: 50 });
    expect(incomplete.rows.map((r) => r.id)).toContain(applicationId);
    const row = incomplete.rows.find((r) => r.id === applicationId)!;
    expect(row.docsComplete).toBe(false);
    expect(row.docsHave).toBe(1);
    expect(row.docsRequired).toBe(3);

    await addApplicationDocument({ token, kind: "PHOTO", fileName: "me.png", mimeType: "image/png", bytes: new Uint8Array(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) });
    await addApplicationDocument({ token, kind: "CERTIFICATE", fileName: "result.pdf", mimeType: "application/pdf", bytes: pdf() });

    const after = await listApplications(fixture.user, { status: "DRAFT", docs: "incomplete", q: email, pageSize: 50 });
    expect(after.rows.map((r) => r.id)).not.toContain(applicationId);
    const complete = await listApplications(fixture.user, { status: "DRAFT", q: email, pageSize: 50 });
    expect(complete.rows[0].docsComplete).toBe(true);
    expect(complete.rows[0].docsHave).toBe(3);
  });

  it("agrees with the applicant-side progress counter", async () => {
    const detail = await applicationDetail(fixture.user, applicationId);
    const progress = documentProgress(detail.documents);
    expect(progress.complete).toBe(true);
    expect(progress.missing).toEqual([]);
  });
});
