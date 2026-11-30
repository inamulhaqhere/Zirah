// zod schemas for authentication and account endpoints (server-side checks included).
import { z } from "zod";

export const emailField = z.string().trim().toLowerCase().max(254).email("Enter a valid email address.");
export const nameField = z.string().trim().min(1, "This field is required.").max(80).regex(/^[\p{L}][\p{L} .'-]*$/u, "Use letters, spaces, hyphens and apostrophes only.");
export const phoneField = z.string().trim().max(32).regex(/^[+\d][\d\s()-]{5,31}$/, "Enter a valid phone number.");

export const divisionCodeField = z.enum(["NATIONAL", "INTERNATIONAL"]);

export const registerSchema = z
  .object({
    email: emailField,
    password: z.string().min(1, "Enter a password.").max(200),
    firstName: nameField,
    lastName: nameField,
    divisionCode: divisionCodeField.optional(),
    phone: phoneField.optional(),
    inviteToken: z.string().min(16).max(256).optional(),
  })
  .strict();

export const loginSchema = z.object({ email: emailField, password: z.string().min(1, "Enter your password.").max(200) }).strict();

export const setupSchema = z.object({ email: emailField, password: z.string().min(1, "Enter a password.").max(200), firstName: nameField, lastName: nameField }).strict();

export const forgotSchema = z.object({ email: emailField }).strict();
export const resetSchema = z.object({ token: z.string().min(16).max(256), password: z.string().min(1, "Enter a password.").max(200) }).strict();

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password.").max(200), newPassword: z.string().min(1, "Enter a new password.").max(200) })
  .strict();

const timezones = new Set(Intl.supportedValuesOf("timeZone"));
export const timezoneField = z.string().refine((v) => timezones.has(v), "Unknown time zone.");

export const profileSchema = z
  .object({
    firstName: nameField.optional(),
    lastName: nameField.optional(),
    phone: phoneField.nullable().optional(),
    timezone: timezoneField.optional(),
    bio: z.string().trim().max(2000).nullable().optional(),
    country: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export type RegisterInput = z.output<typeof registerSchema>;
export type ProfileInput = z.output<typeof profileSchema>;
