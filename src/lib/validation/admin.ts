// zod schemas for administration endpoints.
import { z } from "zod";
import { emailField, nameField, phoneField } from "@/lib/validation/auth";

export const roleKeyField = z.enum(["ACADEMIC_MANAGER", "MENTOR", "STUDENT"]);
export const permissionKeysField = z.array(z.string().trim().min(1).max(64)).max(100);
const reasonField = z.string().trim().min(3, "A reason is required.").max(500);

export const createUserSchema = z
  .object({
    email: emailField,
    firstName: nameField,
    lastName: nameField,
    roleKey: roleKeyField,
    divisionId: z.string().trim().min(1).max(64),
    phone: phoneField.optional(),
    extraPermissions: permissionKeysField.optional(),
    reason: reasonField.optional(),
  })
  .strict();

export const updateUserSchema = z
  .object({
    firstName: nameField.optional(),
    lastName: nameField.optional(),
    phone: phoneField.nullable().optional(),
    roleKey: roleKeyField.optional(),
    divisionId: z.string().trim().min(1).max(64).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    country: z.string().trim().max(80).nullable().optional(),
    bio: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();

export const userStatusSchema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]), reason: reasonField }).strict();

export const divisionAccessSchema = z.object({ divisionIds: z.array(z.string().trim().min(1).max(64)).max(10), reason: reasonField }).strict();

export const setPermissionsSchema = z.object({ permissionKeys: permissionKeysField, reason: reasonField }).strict();

export const createInvitationSchema = z
  .object({
    email: emailField,
    firstName: nameField,
    lastName: nameField,
    roleKey: z.enum(["ACADEMIC_MANAGER", "MENTOR"]),
    divisionId: z.string().trim().min(1).max(64),
    extraPermissions: permissionKeysField.optional(),
  })
  .strict();

export const setRolePermissionsSchema = z.object({ permissionKeys: permissionKeysField }).strict();

export const updateDivisionSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    languageRequirement: z.string().trim().max(1000).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const inquiryStatusSchema = z.object({ status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED"]), note: z.string().trim().max(1000).optional() }).strict();

// ---------- Testimonials ----------

export const testimonialCreateSchema = z
  .object({
    quote: z.string().trim().min(10, "Quote must be at least 10 characters.").max(1200, "Quote must be 1200 characters or fewer."),
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80, "Name must be 80 characters or fewer."),
    programme: z.string().trim().min(2, "Programme must be at least 2 characters.").max(120, "Programme must be 120 characters or fewer."),
    division: z.enum(["NATIONAL", "INTERNATIONAL"]).nullable().optional(),
    outcome: z.string().trim().max(120, "Outcome must be 120 characters or fewer.").nullable().optional(),
    isPublished: z.boolean().optional(),
    sortOrder: z.number().int().min(-10_000).max(10_000).optional(),
  })
  .strict();

export const testimonialUpdateSchema = testimonialCreateSchema.partial();

// ---------- Tutorials ----------

export const tutorialSlugField = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Slug must be at least 3 characters.")
  .max(80, "Slug must be 80 characters or fewer.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens.");

const tutorialText = (max: number, message: string) => z.string().trim().min(1, message).max(max);

export const tutorialBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: tutorialText(200, "A heading needs text.") }).strict(),
  z.object({ type: z.literal("paragraph"), text: tutorialText(4000, "A paragraph needs text.") }).strict(),
  z.object({
    type: z.literal("code"),
    language: z.string().trim().max(40).default("text"),
    code: z.string().min(1, "A code block needs code.").max(20000),
    caption: z.string().trim().max(200).optional(),
  }).strict(),
  z.object({
    type: z.literal("image"),
    assetId: z.string().trim().min(1, "Choose an image."),
    alt: z.string().trim().min(3, "Describe the image for screen readers.").max(300),
    caption: z.string().trim().max(200).optional(),
  }).strict(),
  z.object({ type: z.literal("callout"), text: tutorialText(1000, "A callout needs text.") }).strict(),
  z.object({ type: z.literal("list"), items: z.array(tutorialText(500, "Every list item needs text.")).min(1, "Add at least one item.").max(30) }).strict(),
]);

export const tutorialCreateSchema = z
  .object({
    title: z.string().trim().min(4, "Title must be at least 4 characters.").max(160, "Title must be 160 characters or fewer."),
    slug: tutorialSlugField,
    excerpt: z.string().trim().min(10, "Write a one-line summary.").max(300, "Excerpt must be 300 characters or fewer."),
    coverAssetId: z.string().trim().min(1).nullable().optional(),
    division: z.enum(["NATIONAL", "INTERNATIONAL"]).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(8).optional(),
    body: z.array(tutorialBlockSchema).min(1, "Add at least one block.").max(200),
    status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  })
  .strict();

export const tutorialUpdateSchema = tutorialCreateSchema.partial();

// ---------- System settings ----------

export const attendancePolicySchema = z
  .object({
    minPresentRatio: z.number().min(0.3).max(1),
    minPartialRatio: z.number().min(0).max(0.9),
    lateGraceMinutes: z.number().int().min(0).max(60),
    maxHeartbeatGapSeconds: z.number().int().min(20).max(120),
  })
  .strict()
  .refine((p) => p.minPartialRatio < p.minPresentRatio, { message: "minPartialRatio must be lower than minPresentRatio.", path: ["minPartialRatio"] });

export const platformSettingSchema = z
  .object({ appName: z.string().trim().min(1).max(120), supportEmail: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254).nullable() })
  .strict();

// ---------- AI feature settings ----------

export const aiSettingSchema = z
  .object({
    isEnabled: z.boolean(),
    provider: z.enum(["none", "openai", "anthropic", "google", "ollama", "custom"]),
    model: z.string().trim().max(120).nullable().optional(),
    requiresHumanReview: z.literal(true),
    config: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

// ---------- List filters ----------

export const optionalDate = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date")
  .transform((v) => new Date(v))
  .optional();

export const userListShape = {
  roleKey: z.enum(["SUPER_ADMIN", "ACADEMIC_MANAGER", "MENTOR", "STUDENT"]).optional(),
  divisionId: z.string().trim().min(1).max(64).optional(),
  status: z.enum(["ACTIVE", "INVITED", "SUSPENDED", "LOCKED", "DEACTIVATED"]).optional(),
};

export const invitationListShape = {
  status: z.enum(["PENDING", "ACCEPTED", "EXPIRED"]).optional(),
  divisionId: z.string().trim().min(1).max(64).optional(),
};

export const auditListShape = {
  action: z.string().trim().min(1).max(64).optional(),
  actorId: z.string().trim().min(1).max(64).optional(),
  entityType: z.string().trim().min(1).max(64).optional(),
  divisionId: z.string().trim().min(1).max(64).optional(),
  from: optionalDate,
  to: optionalDate,
};

export const inquiryListShape = { status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED"]).optional() };
export const paymentListShape = {
  status: z.enum(["NOT_REQUIRED", "PENDING", "AWAITING_PAYMENT", "RECORDED", "VERIFIED", "FAILED", "REFUNDED"]).optional(),
  divisionId: z.string().trim().min(1).max(64).optional(),
  sort: z.enum(["created", "amount", "student", "status"]).optional(),
  dir: z.enum(["asc", "desc"]).optional(),
};

export const reportShape = { divisionId: z.string().trim().min(1).max(64).optional(), from: optionalDate, to: optionalDate };
// ---------- Certificate template ----------

export const CERTIFICATE_LAYOUTS = ["classic", "modern", "minimal"] as const;

export const certificateTemplateSchema = z
  .object({
    heading: z.string().trim().min(4, "Heading is too short.").max(60),
    presentation: z.string().trim().min(4).max(120),
    completion: z.string().trim().min(4).max(120),
    signatureLabel: z.string().trim().min(3).max(60),
    footerNote: z.string().trim().max(80),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex colour."),
    layout: z.enum(CERTIFICATE_LAYOUTS),
    showSeal: z.boolean(),
  })
  .strict();

export type CertificateTemplate = z.infer<typeof certificateTemplateSchema>;

export const DEFAULT_CERTIFICATE_TEMPLATE: CertificateTemplate = {
  heading: "Certificate of completion",
  presentation: "This certificate is proudly presented to",
  completion: "for successfully completing",
  signatureLabel: "Mentor / Authorized Signatory",
  footerNote: "Mastery. Originality. Belonging.",
  accent: "#1f6f5c",
  layout: "classic",
  showSeal: true,
};
