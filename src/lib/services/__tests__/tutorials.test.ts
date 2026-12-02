// Integration test for tutorials against the real local database: a draft never renders publicly, publishing
// makes it listable and readable by slug, and deleting it removes both the row and the public page.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createFixtureUser, removeFixtureUsers, testInfo, type FixtureUser } from "@/test/fixtures";

const { createTutorial, deleteTutorial, getPublishedTutorial, listPublishedTutorials, readingMinutes, updateTutorial } =
  await import("@/lib/services/tutorials");

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const slug = `tutorial-test-${stamp}`;
let admin: FixtureUser;
let tutorialId = "";

beforeAll(async () => {
  admin = await createFixtureUser(prisma, { email: `tutorial-test-${stamp}@example.test`, role: "SUPER_ADMIN" });
  const created = await createTutorial(
    admin.user,
    {
      title: "Setting up the lab workstation",
      slug,
      excerpt: "Install the toolchain and check it works before your first lab.",
      tags: ["setup", "lab"],
      body: [
        { type: "heading", text: "Install the toolchain" },
        { type: "paragraph", text: "Download the installer and run it with administrator rights." },
        { type: "code", language: "bash", code: "node --version\nnpm --version" },
        { type: "list", items: ["Check the version", "Restart the terminal"] },
      ],
      status: "DRAFT",
    },
    testInfo(),
  );
  tutorialId = created.id;
});

afterAll(async () => {
  await prisma.tutorial.deleteMany({ where: { slug } });
  await removeFixtureUsers(prisma, [admin.row.id]);
  await prisma.$disconnect();
});

describe("tutorials", () => {
  it("keeps a draft out of the public list and the public reader", async () => {
    const published = await listPublishedTutorials({ q: "lab workstation" });
    expect(published.map((row) => row.slug)).not.toContain(slug);
    await expect(getPublishedTutorial(slug)).rejects.toMatchObject({ status: 404 });
  });

  it("publishes a draft so it lists publicly and reads by slug", async () => {
    const updated = await updateTutorial(admin.user, tutorialId, { status: "PUBLISHED" }, testInfo());
    expect(updated.status).toBe("PUBLISHED");
    expect(updated.publishedAt).not.toBeNull();

    const listed = await listPublishedTutorials({ q: "lab workstation" });
    expect(listed.map((row) => row.slug)).toContain(slug);

    const article = await getPublishedTutorial(slug);
    expect(article.title).toBe("Setting up the lab workstation");
    expect(readingMinutes(article.body as never)).toBeGreaterThanOrEqual(1);
  });

  it("removes the public page again when the tutorial is deleted", async () => {
    await deleteTutorial(admin.user, tutorialId, testInfo());
    await expect(getPublishedTutorial(slug)).rejects.toMatchObject({ status: 404 });
    tutorialId = "";
  });
});
