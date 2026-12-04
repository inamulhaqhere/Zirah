// Characterisation tests for the application document slots, run against the real local database.
// They pin the rules the wizard and the staff checklist both rely on: which kind goes where, what
// replaces what, and what is refused before a single byte is stored.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addApplicationDocument, removeApplicationDocument, startApplication } from "@/lib/services/admissions";
import { KIND_CAP, documentProgress } from "@/lib/apply-document-slots";

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const email = `docs-test-${stamp}@example.test`;
let reference = "";
let token = "";

const pdf = () => new Uint8Array(Buffer.from("%PDF-1.4\napplication\n"));
const png = () => new Uint8Array(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]));
const jpeg = () => new Uint8Array(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]));

const attach = (kind: "PHOTO" | "RESUME" | "CERTIFICATE", bytes: Uint8Array, name = "file") =>
  addApplicationDocument({ token, kind, fileName: name, mimeType: "application/octet-stream", bytes });

beforeAll(async () => {
  const started = await startApplication({
    firstName: "Docs",
    lastName: "Test",
    email,
    divisionCode: "NATIONAL",
    sessionKey: `docs-${stamp}`,
  });
  reference = started.reference;
  token = started.token;
});

afterAll(async () => {
  await prisma.application.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe("application document slots", () => {
  it("stores a photo and a PDF résumé under their own kinds", async () => {
    const photo = await attach("PHOTO", png(), "me.png");
    const resume = await attach("RESUME", pdf(), "cv.pdf");
    expect(photo.kind).toBe("PHOTO");
    expect(photo.mimeType).toBe("image/png");
    expect(resume.kind).toBe("RESUME");
    expect(resume.mimeType).toBe("application/pdf");
  });

  it("replaces the photo instead of stacking a second one", async () => {
    const before = await prisma.applicationDocument.count({ where: { applicationId: (await prisma.application.findUniqueOrThrow({ where: { reference } })).id, kind: "PHOTO" } });
    await attach("PHOTO", jpeg(), "new-photo.jpg");
    const rows = await prisma.applicationDocument.findMany({ where: { applicationId: (await prisma.application.findUniqueOrThrow({ where: { reference } })).id, kind: "PHOTO" } });
    expect(before).toBe(1);
    expect(rows).toHaveLength(1);
    expect(rows[0].fileName).toBe("new-photo.jpg");
    expect(rows[0].mimeType).toBe("image/jpeg");
  });

  it("refuses a résumé that is not really a PDF, and a photo that is a PDF", async () => {
    await expect(attach("RESUME", jpeg(), "cv.jpg")).rejects.toMatchObject({ status: 400 });
    await expect(attach("PHOTO", pdf(), "photo.pdf")).rejects.toMatchObject({ status: 400 });
  });

  it("refuses bytes that are neither a PDF nor an image, whatever the name says", async () => {
    const exe = new Uint8Array(Buffer.from("MZ\u0000\u0000 not a document"));
    await expect(attach("RESUME", exe, "cv.pdf")).rejects.toMatchObject({ status: 400 });
    await expect(
      addApplicationDocument({ token, kind: "CERTIFICATE", fileName: "cv.pdf", mimeType: "application/pdf", bytes: exe }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("caps certificates at three and reports what is still missing", async () => {
    for (let i = 0; i < KIND_CAP.CERTIFICATE; i += 1) await attach("CERTIFICATE", pdf(), `cert-${i}.pdf`);
    await expect(attach("CERTIFICATE", pdf(), "cert-4.pdf")).rejects.toMatchObject({ status: 400 });

    const app = await prisma.application.findUniqueOrThrow({ where: { reference } });
    const documents = await prisma.applicationDocument.findMany({ where: { applicationId: app.id } });
    const progress = documentProgress(documents);
    expect(progress.required).toBe(3);
    expect(progress.have).toBe(3);
    expect(progress.complete).toBe(true);
    expect(progress.missing).toEqual([]);
  });

  it("removes one attachment without touching the others", async () => {
    const app = await prisma.application.findUniqueOrThrow({ where: { reference } });
    const before = await prisma.applicationDocument.count({ where: { applicationId: app.id } });
    const cert = await prisma.applicationDocument.findFirstOrThrow({ where: { applicationId: app.id, kind: "CERTIFICATE" } });
    await removeApplicationDocument(token, cert.id);
    expect(await prisma.applicationDocument.count({ where: { applicationId: app.id } })).toBe(before - 1);
  });

  it("refuses a token that belongs to no application", async () => {
    await expect(
      addApplicationDocument({ token: "not-a-real-token", kind: "RESUME", fileName: "cv.pdf", mimeType: "application/pdf", bytes: pdf() }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
