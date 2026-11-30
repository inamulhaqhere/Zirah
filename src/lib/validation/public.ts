// zod schemas for public (unauthenticated) endpoints.
import { z } from "zod";
import { divisionCodeField, emailField } from "@/lib/validation/auth";

export const courseLevelField = z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "PROFESSIONAL"]);

export const publicCourseListShape = { divisionCode: divisionCodeField.optional(), level: courseLevelField.optional() };

export const publicInquirySchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name.").max(120),
    email: emailField,
    phone: z.string().trim().max(32).regex(/^[+\d][\d\s()-]{5,31}$/, "Enter a valid phone number.").optional(),
    subject: z.string().trim().min(2, "Enter a subject.").max(200),
    message: z.string().trim().min(10, "Message must be at least 10 characters.").max(5000),
    divisionInterest: divisionCodeField.optional(),
  })
  .strict();
