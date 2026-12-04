// Education history: the wizard sends the whole list every time, so the rules that matter are
// trimming, dropping half-filled rows, clamping the years and replacing — never merging.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { normalizeEducationEntries, resumeApplication, saveApplicationStep, startApplication } from "@/lib/services/admissions";
import { resumeSheetByToken } from "@/lib/services/application-resume";
import { MAX_EDUCATION_ENTRIES } from "@/lib/apply-document-slots";

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const email = `edu-test-${stamp}@example.test`;
let reference = "";
let token = "";

beforeAll(async () => {
  const started = await startApplication({
    firstName: "Edu",
    lastName: "Test",
    email,
    divisionCode: "NATIONAL",
    sessionKey: `edu-${stamp}`,
  });
  reference = started.reference;
  token = started.token;
});

afterAll(async () => {
  await prisma.application.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe("normalizeEducationEntries", () => {
  it("drops rows with no institute or no qualification", () => {
    const rows = normalizeEducationEntries([
      { institute: "GC Lahore", qualification: "FSc" },
      { institute: "", qualification: "Matric" },
      { institute: "Punjab University", qualification: "  " },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ institute: "GC Lahore", qualification: "FSc", position: 0 });
  });

  it("clamps years outside a plausible range and keeps grade empty as null", () => {
    const rows = normalizeEducationEntries([{ institute: "A", qualification: "B", yearFrom: 1800, yearTo: 2999, grade: "  " }]);
    expect(rows[0].yearFrom).toBeNull();
    expect(rows[0].yearTo).toBeNull();
    expect(rows[0].grade).toBeNull();
  });

  it(`keeps at most ${MAX_EDUCATION_ENTRIES} rows and numbers them in order`, () => {
    const rows = normalizeEducationEntries(
      Array.from({ length: 7 }, (_, i) => ({ institute: `School ${i}`, qualification: "Course" })),
    );
    expect(rows).toHaveLength(MAX_EDUCATION_ENTRIES);
    expect(rows.map((r) => r.position)).toEqual([0, 1, 2, 3]);
  });

  it("treats an omitted list as no change and an empty list as clear", () => {
    expect(normalizeEducationEntries(undefined)).toEqual([]);
    expect(normalizeEducationEntries([])).toEqual([]);
  });
});

describe("saving education history", () => {
  it("replaces the stored rows instead of stacking them", async () => {
    await saveApplicationStep({
      token,
      step: 3,
      education: "Matric and FSc.",
      educationEntries: [
        { institute: "GC Lahore", qualification: "FSc", yearFrom: 2021, yearTo: 2023 },
        { institute: "City School", qualification: "Matric", yearFrom: 2019, yearTo: 2021 },
      ],
    });
    await saveApplicationStep({
      token,
      step: 3,
      educationEntries: [{ institute: "Punjab University", qualification: "BS Computer Science", yearFrom: 2023 }],
    });
    const resumed = await resumeApplication(token);
    expect(resumed.educationEntries).toHaveLength(1);
    expect(resumed.educationEntries[0].institute).toBe("Punjab University");
  });

  it("leaves the rows alone when the step does not send them", async () => {
    await saveApplicationStep({ token, step: 3, availability: "Weekday evenings" });
    const resumed = await resumeApplication(token);
    expect(resumed.educationEntries).toHaveLength(1);
    expect(resumed.availability).toBe("Weekday evenings");
  });

  it("renders the same history on the printable résumé, reached by token", async () => {
    const sheet = await resumeSheetByToken(reference, token);
    expect(sheet.entries[0].qualification).toBe("BS Computer Science");
    expect(sheet.educationSummary).toBe("Matric and FSc.");
  });

  it("refuses a résumé link with the wrong token or reference", async () => {
    await expect(resumeSheetByToken(reference, "wrong-token")).rejects.toMatchObject({ status: 404 });
    await expect(resumeSheetByToken("ZIR-0000-0000", token)).rejects.toMatchObject({ status: 404 });
  });
});
