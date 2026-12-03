// zod schemas for the public admissions wizard and the staff decision endpoints.
import { z } from "zod";
import { divisionCodeField, emailField, nameField, phoneField } from "@/lib/validation/auth";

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
    consent: z.literal(true, { message: "Please accept the privacy notice to continue." }),
    sessionKey: z.string().trim().max(64).optional(),
  })
  .strict();

export const decisionSchema = z
  .object({
    status: z.enum(["UNDER_REVIEW", "WAITLISTED", "ADMITTED", "DECLINED"]),
    note: z.string().trim().max(2000).optional(),
    notify: z.boolean().optional(),
  })
  .strict();
