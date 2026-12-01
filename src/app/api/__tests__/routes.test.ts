// Route-handler tests: the exported handlers are called with real requests, so the wiring
// above the service layer (auth, errors, headers) is covered too, not just the services.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

// `connection()` asks Next for the live request scope, which does not exist when a handler is
// called directly; in a test it is a no-op.
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => {} };
});

// No cookie jar outside a request either: an empty jar means "signed out".
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, has: () => false, set: () => {}, delete: () => {} }),
}));
import { GET as notificationsGet } from "@/app/api/notifications/route";
import { GET as thumbnailGet } from "@/app/api/public/courses/[slug]/thumbnail/route";
import { POST as clientErrorsPost } from "@/app/api/client-errors/route";
import { GET as cronGet } from "@/app/api/cron/daily/route";

const prisma = new PrismaClient();

function get(url: string, init?: { headers?: Record<string, string> }) {
  return new NextRequest(new URL(url, "http://localhost:3000"), { headers: init?.headers });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/notifications", () => {
  it("answers 401 unauthenticated instead of 500 when no one is signed in", async () => {
    const res = await notificationsGet(get("/api/notifications"), { params: Promise.resolve({}) });
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("unauthenticated");
  });
});

describe("GET /api/public/courses/[slug]/thumbnail", () => {
  it("answers 404 with no-store for a course that has no cover", async () => {
    const res = await thumbnailGet(new Request("http://localhost:3000/api/public/courses/nope/thumbnail"), {
      params: Promise.resolve({ slug: `missing-${Date.now()}` }),
    });
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});

describe("POST /api/client-errors", () => {
  it("refuses a cross-origin report", async () => {
    const res = await clientErrorsPost(
      new Request("http://localhost:3000/api/client-errors", {
        method: "POST",
        headers: { origin: "https://evil.example", host: "localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({ message: "boom" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("accepts a same-origin crash report and logs it as one line", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await clientErrorsPost(
      new Request("http://localhost:3000/api/client-errors", {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({ message: "render failed", digest: "abc123", url: "http://localhost:3000/courses" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(spy.mock.calls[0][0]));
    expect(line.event).toBe("client.crash");
    expect(line.digest).toBe("abc123");
  });

  it("rejects a body that is not JSON", async () => {
    const res = await clientErrorsPost(
      new Request("http://localhost:3000/api/client-errors", {
        method: "POST",
        headers: { host: "localhost:3000", "content-type": "application/json" },
        body: "not json",
      }),
    );
    expect(res.status).toBe(400);
  });
});

describe("GET /api/cron/daily", () => {
  beforeEach(() => vi.stubEnv("CRON_SECRET", "test-cron-secret"));

  it("refuses a caller without the cron secret", async () => {
    const res = await cronGet(
      new Request("http://localhost:3000/api/cron/daily", { headers: { authorization: "Bearer wrong" } }),
    );
    expect(res.status).toBe(401);
  });

  it("refuses every caller when CRON_SECRET is unset", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = await cronGet(
      new Request("http://localhost:3000/api/cron/daily", { headers: { authorization: "Bearer " } }),
    );
    expect(res.status).toBe(401);
  });

  it("purges expired rate-limit buckets and reports what it did", async () => {
    const key = `cron-test:${Date.now()}`;
    await prisma.rateLimitBucket.create({ data: { key, count: 5, resetAt: new Date(Date.now() - 60_000) } });
    const res = await cronGet(
      new Request("http://localhost:3000/api/cron/daily", { headers: { authorization: "Bearer test-cron-secret" } }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.bucketsPurged).toBeGreaterThanOrEqual(1);
    expect(await prisma.rateLimitBucket.findUnique({ where: { key } })).toBeNull();
  });

  it("reminds a student once about a claim that waited over three days, and not again on a rerun", async () => {
    const now = new Date();
    const division = await prisma.division.findUniqueOrThrow({ where: { code: "NATIONAL" } });
    const role = await prisma.role.findUniqueOrThrow({ where: { key: "STUDENT" } });
    const course = await prisma.course.findFirstOrThrow({ where: { divisionId: division.id } });
    const student = await prisma.user.create({
      data: {
        email: `cron-${now.getTime()}@example.test`,
        passwordHash: "scrypt$integration-test$not-a-real-login",
        firstName: "Cron", lastName: "Student", roleId: role.id, divisionId: division.id,
      },
    });
    const asset = await prisma.fileAsset.create({
      data: {
        ownerId: student.id, divisionId: division.id, category: "receipt",
        fileKey: `test/cron-receipt-${now.getTime()}`, fileName: "receipt.png",
        mimeType: "image/png", sizeBytes: 4, sha256: `cron${now.getTime()}`,
      },
    });
    const enrollment = await prisma.enrollment.create({
      data: { studentId: student.id, courseId: course.id, divisionId: division.id, status: "PAYMENT_PENDING" },
    });
    await prisma.paymentRecord.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: student.id,
        amount: 100,
        currency: course.currency,
        provider: "BANK_TRANSFER",
        status: "PENDING",
        receiptAssetId: asset.id,
        createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      },
    });
    const auth = { authorization: "Bearer test-cron-secret" };
    const first = await (await cronGet(new Request("http://localhost:3000/api/cron/daily", { headers: auth }))).json();
    const second = await (await cronGet(new Request("http://localhost:3000/api/cron/daily", { headers: auth }))).json();
    expect(first.ok).toBe(true);
    expect(first.remindersSent).toBeGreaterThanOrEqual(1);
    // The second run sees the reminder sent minutes ago and stays quiet.
    expect(second.remindersSent).toBe(0);
    const reminders = await prisma.notification.count({
      where: { userId: student.id, href: "/portal/student/payments" },
    });
    expect(reminders).toBe(1);
    await prisma.notification.deleteMany({ where: { userId: student.id } });
    await prisma.paymentRecord.deleteMany({ where: { studentId: student.id } });
    await prisma.enrollment.deleteMany({ where: { id: enrollment.id } });
    await prisma.fileAsset.deleteMany({ where: { id: asset.id } });
    await prisma.user.deleteMany({ where: { id: student.id } });
  });
});
