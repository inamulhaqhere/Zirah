// zod schemas for the public admissions wizard and the staff decision endpoints.
import { z } from "zod";
import { divisionCodeField, emailField, nameField, phoneField } from "@/lib/validation/auth";
import { MAX_EDUCATION_ENTRIES } from "@/lib/apply-document-slots";

export const resumeTokenField = z.string().trim().min(16, "This link is incomplete.").max(256);
export const applicationReferenceField = z.string().trim().min(6, "Enter your reference number.").max(24).toUpperCase();

/** Step 1 — who you are. Enough to create a resumable draft. */
export const startApplicationSchema = z
  .object({
    firstName: nameField,
    lastName: nameField,
    email: emailField,
    phone: phoneField.optional(),
    divisionCode: divisionCodeField,
    sessionKey: z.string().trim().max(64).optional(),
  })
  .strict();

/** Steps 2–4 save partial progress, so every field stays optional. */
export const saveStepSchema = z
  .object({
    token: resumeTokenField,
    step: z.coerce.number().int().min(1).max(4),
    firstName: nameField.optional(),
    lastName: nameField.optional(),
    phone: phoneField.nullable().optional(),
    divisionCode: divisionCodeField.optional(),
    courseId: z.string().trim().max(64).nullable().optional(),
    education: z.string().trim().max(500).nullable().optional(),
    motivation: z.string().trim().max(3000).nullable().optional(),
    availability: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().max(80).nullable().optional(),
    dateOfBirth: z.string().trim().max(10).nullable().optional(),
    preferredTiming: z.string().trim().max(80).nullable().optional(),
    guardianName: z.string().trim().max(120).nullable().optional(),
    guardianPhone: phoneField.nullable().optional().or(z.literal("")),
    heardAbout: z.string().trim().max(80).nullable().optional(),
    identityNumber: z.string().trim().max(30).nullable().optional(),
    educationEntries: z
      .array(
        z.object({
          institute: z.string().trim().max(160),
          qualification: z.string().trim().max(160),
          yearFrom: z.number().int().nullable().optional(),
          yearTo: z.number().int().nullable().optional(),
          grade: z.string().trim().max(60).nullable().optional(),
        }),
      )
      .max(MAX_EDUCATION_ENTRIES)
      .optional(),
    sessionKey: z.string().trim().max(64).optional(),
  })
  .strict();

export const submitApplicationSchema = z
  .object({
    token: resumeTokenField,
    courseId: z.string().trim().min(1, "Choose a course."),
    education: z.string().trim().min(10, "Tell us about your education in at least 10 characters.").max(500),
    motivation: z.string().trim().min(40, "Write at least 40 characters so the team can assess your application.").max(3000),
    availability: z.string().trim().min(2, "Tell us when you can study.").max(200),
    city: z.string().trim().min(2, "Tell us your city.").max(80),
    /** ISO date (yyyy-mm-dd); the applicant must be old enough to join a cohort. */
    dateOfBirth: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker.")
      .refine((value) => {
        const born = new Date(`${value}T00:00:00Z`).getTime();
        if (Number.isNaN(born)) return false;
        const age = (Date.now() - born) / (365.25 * 24 * 3600 * 1000);
        return age >= 13 && age <= 100;
      }, "Applicants must be at least 13 years old."),
    preferredTiming: z.string().trim().max(80).optional(),
    guardianName: z.string().trim().max(120).optional(),
    guardianPhone: z.string().trim().max(30).optional(),
    heardAbout: z.string().trim().max(80).optional(),
    identityNumber: z.string().trim().max(30).optional(),
    consent: z.literal(true, { message: "Please accept the privacy notice to continue." }),
    sessionKey: z.string().trim().max(64).optional(),
  })
  .strict();

export const documentReviewSchema = z
  .object({
    checked: z.boolean(),
    note: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export const decisionSchema = z
  .object({
    status: z.enum(["UNDER_REVIEW", "WAITLISTED", "ADMITTED", "DECLINED"]),
    note: z.string().trim().max(2000).optional(),
    notify: z.boolean().optional(),
  })
  .strict();
