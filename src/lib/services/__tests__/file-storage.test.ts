// Integration test for upload storage against the real local database: bytes are persisted in Postgres,
// so they survive a fresh process/deploy, and the stored row is cleaned up afterwards.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileBytes, storeUpload } from "@/lib/services/files";

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const email = `files-test-${stamp}@example.test`;
let ownerId = "";

beforeAll(async () => {
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
  const owner = await prisma.user.create({
    data: { email, passwordHash: "scrypt$integration-test$not-a-real-login", firstName: "Files", lastName: "Test", roleId: role.id },
  });
  ownerId = owner.id;
});

afterAll(async () => {
  await prisma.fileAsset.deleteMany({ where: { ownerId } });
  await prisma.user.deleteMany({ where: { id: ownerId } });
  await prisma.$disconnect();
});

const upload = (name: string, type: string, body: string) => ({
  name,
  type,
  size: Buffer.byteLength(body),
  arrayBuffer: async () => new Uint8Array(Buffer.from(body)).buffer,
});

describe("file storage", () => {
  it("keeps uploaded bytes in the database and reads them back unchanged", async () => {
    const body = "%PDF-1.4 bank transfer receipt\n";
    const created = await storeUpload({ id: ownerId }, "receipts", upload("receipt.pdf", "application/pdf", body));

    const row = await prisma.fileAsset.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.bytes).not.toBeNull();
    expect(Buffer.from(row.bytes!)).toEqual(Buffer.from(body));
    expect(row.sizeBytes).toBe(Buffer.byteLength(body));
    expect(row.sha256).toHaveLength(64);

    const read = await fileBytes(row);
    expect(read.toString()).toBe(body);
    expect(created.category).toBe("receipts");
  });

  it("rejects a file type outside the allow list before writing anything", async () => {
    const before = await prisma.fileAsset.count({ where: { ownerId } });
    await expect(storeUpload({ id: ownerId }, "receipts", upload("run.exe", "application/x-msdownload", "MZ"))).rejects.toMatchObject({ status: 400 });
    expect(await prisma.fileAsset.count({ where: { ownerId } })).toBe(before);
  });
});
