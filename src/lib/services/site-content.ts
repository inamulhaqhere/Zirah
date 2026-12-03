// Site editor: editable marketing copy, uploaded brand artwork and admin-added page blocks.
// Code holds the defaults, so a missing row (or a failed migration) still renders the real site.
import { z } from "zod";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ApiError, badRequest, notFound, ok, parseBody } from "@/lib/api/handler";
import { requirePermission } from "@/lib/rbac/guard";
import { auditRequest, clientInfo } from "@/lib/api/request";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { reportError } from "@/lib/observability/logger";
import { PROMISE } from "@/content/brand";

export type ContentField = {
  id: string;
  label: string;
  group: "Home" | "About" | "Blog" | "Courses" | "Footer" | "Contact";
  fallback: string;
  multiline?: boolean;
  hint?: string;
};

/** Every editable string on the public site. Ids are stable; renaming one loses its saved value. */
export const CONTENT_FIELDS: ContentField[] = [
  { id: "home.hero.eyebrow", label: "Hero eyebrow", group: "Home", fallback: "LEARN · BUILD · BELONG" },
  { id: "home.hero.title", label: "Hero headline", group: "Home", fallback: "Mastery. Originality.", hint: "Shown on one line, then the highlighted word underneath." },
  { id: "home.hero.accent", label: "Hero highlighted word", group: "Home", fallback: "Belonging." },
  { id: "home.hero.promise", label: "Hero paragraph", group: "Home", fallback: PROMISE, multiline: true },
  { id: "home.hero.primary", label: "Primary button", group: "Home", fallback: "Explore Programs" },
  { id: "home.hero.primaryHref", label: "Primary button link", group: "Home", fallback: "/courses" },
  { id: "home.hero.secondary", label: "Secondary button", group: "Home", fallback: "Join the Academy" },
  { id: "home.hero.secondaryHref", label: "Secondary button link", group: "Home", fallback: "/register" },

  { id: "home.about.title", label: "About heading", group: "About", fallback: "Build a stronger, smarter, and more open community." },
  { id: "home.about.body", label: "About paragraph", group: "About", fallback: "A learning community where people discover the field, practise it properly and help each other go further.", multiline: true },
  { id: "home.about.link", label: "About link label", group: "About", fallback: "Our Story" },

  { id: "blog.eyebrow", label: "Blog eyebrow", group: "Blog", fallback: "FIELD NOTES" },
  { id: "blog.title", label: "Blog heading", group: "Blog", fallback: "Blog" },
  { id: "blog.intro", label: "Blog introduction", group: "Blog", fallback: "Short, practical guides written by Zirah mentors — the setup steps, the code that finally worked, and the exam habits that actually earn marks.", multiline: true },

  { id: "courses.eyebrow", label: "Courses eyebrow", group: "Courses", fallback: "COURSE CATALOGUE" },
  { id: "courses.title", label: "Courses heading", group: "Courses", fallback: "Courses" },
  { id: "courses.intro", label: "Courses introduction", group: "Courses", fallback: "Programs published by Zirah Academy across its divisions. Filter by division, level or keyword to find the right starting point.", multiline: true },

  { id: "footer.tagline", label: "Footer tagline", group: "Footer", fallback: "Your starting point does not determine how far you can go.", multiline: true },
  { id: "footer.copyright", label: "Footer copyright", group: "Footer", fallback: "Zirah Academy. All rights reserved." },
  { id: "contact.email", label: "Public email", group: "Contact", fallback: "" },
  { id: "contact.phone", label: "Public phone", group: "Contact", fallback: "" },
];

export type SiteContent = Record<string, string>;

export const CONTENT_DEFAULTS: SiteContent = Object.fromEntries(CONTENT_FIELDS.map((f) => [f.id, f.fallback]));

/** Defaults merged with whatever the admin has saved. Never throws. */
export async function getSiteContent(): Promise<SiteContent> {
  try {
    const rows = await prisma.siteContent.findMany({ select: { key: true, value: true } });
    const saved: SiteContent = {};
    for (const row of rows) {
      if (row.key in CONTENT_DEFAULTS) saved[row.key] = row.value;
    }
    return { ...CONTENT_DEFAULTS, ...saved };
  } catch (err) {
    reportError("siteContent.read", err);
    return { ...CONTENT_DEFAULTS };
  }
}

/** Sections that can be hidden from the admin without touching code. */
export const SECTION_CATALOGUE: { page: string; pageLabel: string; sections: { id: string; label: string }[] }[] = [
  {
    page: "/",
    pageLabel: "Home",
    sections: [
      { id: "hero", label: "Hero" },
      { id: "features", label: "Feature strip" },
      { id: "about", label: "About ZIRAH" },
      { id: "programs", label: "Programmes" },
      { id: "stats", label: "Statistics band" },
      { id: "community", label: "Community band" },
      { id: "philosophy", label: "Philosophy" },
      { id: "voices", label: "Testimonials" },
      { id: "how", label: "How it works" },
      { id: "faq", label: "FAQ" },
      { id: "cta", label: "Closing call to action" },
    ],
  },
  {
    page: "/blog",
    pageLabel: "Blog",
    sections: [{ id: "featured", label: "Latest article hero" }],
  },
];

export const sectionKey = (page: string, section: string) => `section.${page}.${section}`;

/** Keys of hidden sections; anything not listed is visible. */
export async function getHiddenSections(): Promise<Set<string>> {
  try {
    const rows = await prisma.siteContent.findMany({ where: { key: { startsWith: "section." } }, select: { key: true, value: true } });
    return new Set(rows.filter((row) => row.value === "off").map((row) => row.key));
  } catch (err) {
    reportError("siteContent.sections", err);
    return new Set<string>();
  }
}

export function isSectionVisible(hidden: Set<string>, page: string, section: string): boolean {
  return !hidden.has(sectionKey(page, section));
}

export async function setSectionVisible(page: string, section: string, visible: boolean, actorId: string) {
  const key = sectionKey(page, section);
  await prisma.siteContent.upsert({
    where: { key },
    create: { key, value: visible ? "on" : "off", updatedById: actorId },
    update: { value: visible ? "on" : "off", updatedById: actorId },
  });
}

/* ── Page blocks: extra content an admin adds without a deploy ─────────────── */

export const BLOCK_KINDS = ["HEADING", "PARAGRAPH", "NOTICE", "CTA"] as const;

export type PageBlockRow = {
  id: string;
  page: string;
  kind: string;
  text: string;
  href: string | null;
  position: number;
  isPublished: boolean;
};

const blockSchema = z.object({
  page: z.string().trim().min(1).max(120),
  kind: z.enum(BLOCK_KINDS).default("PARAGRAPH"),
  text: z.string().trim().min(1).max(2000),
  href: z.string().trim().max(300).nullable().optional(),
  isPublished: z.boolean().default(true),
});

function toBlock(row: PageBlockRow): PageBlockRow {
  return { id: row.id, page: row.page, kind: row.kind, text: row.text, href: row.href, position: row.position, isPublished: row.isPublished };
}

export async function listBlocks(page?: string): Promise<PageBlockRow[]> {
  try {
    const rows = await prisma.pageBlock.findMany({
      where: page ? { page } : {},
      orderBy: [{ page: "asc" }, { position: "asc" }, { createdAt: "asc" }],
      take: 200,
    });
    return rows.map(toBlock);
  } catch (err) {
    reportError("siteContent.blocks", err);
    return [];
  }
}

export async function listPublishedBlocks(page: string): Promise<PageBlockRow[]> {
  return (await listBlocks(page)).filter((block) => block.isPublished);
}

/* ── Brand artwork ─────────────────────────────────────────────────────────── */

export const ASSET_SLOTS = ["logo-header", "logo-footer", "favicon"] as const;
const ASSET_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]);
const MAX_ASSET = 3 * 1024 * 1024;

export async function getAsset(slot: string) {
  try {
    return await prisma.siteAsset.findUnique({ where: { slot }, select: { mimeType: true, bytes: true, updatedAt: true } });
  } catch {
    return null;
  }
}

/** Versioned URL for an uploaded brand file, or null to keep the built-in mark. */
export async function assetUrl(slot: string): Promise<string | null> {
  const asset = await getAsset(slot);
  return asset ? `/api/site-assets/${slot}?v=${asset.updatedAt.getTime()}` : null;
}

function parseAssetDataUrl(value: string) {
  const match = /^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(value.trim());
  if (!match) throw badRequest("Upload a PNG, SVG, JPEG or WebP file.");
  const mimeType = match[1].toLowerCase();
  if (!ASSET_TYPES.has(mimeType)) throw badRequest("Upload a PNG, SVG, JPEG or WebP file.");
  const bytes = Uint8Array.from(Buffer.from(match[2], "base64"));
  if (bytes.length === 0) throw badRequest("That file is empty.");
  if (bytes.length > MAX_ASSET) throw badRequest("Brand files are limited to 3 MB.");
  return { mimeType, bytes };
}

/* ── Dispatch ─────────────────────────────────────────────────────────────── */

const saveSchema = z.object({ values: z.record(z.string(), z.string().max(4000)) });

function migrationHint(err: unknown): never {
  reportError("siteContent.write", err);
  throw new ApiError(503, "migration_pending", "The site editor needs the latest database migration.");
}

export async function contentDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second] = path;

  if (method === "PUT" && !head) {
    const { user } = await requirePermission("settings.manage");
    const { values } = await parseBody(req, saveSchema);
    const rows = Object.entries(values).filter(([key]) => key in CONTENT_DEFAULTS);
    for (const [key, value] of rows) {
      await prisma.siteContent
        .upsert({
          where: { key },
          create: { key, value, updatedById: user.id },
          update: { value, updatedById: user.id },
        })
        .catch(migrationHint);
    }
    await audit(prisma, {
      actor: user,
      action: "sitecontent.updated",
      entityType: "site_content",
      entityId: rows.map(([key]) => key).join(",").slice(0, 200) || "-",
      after: sanitizeSnapshot(Object.fromEntries(rows)),
      request: auditRequest(clientInfo(req)),
    }).catch(() => undefined);
    return ok(await getSiteContent());
  }

  if (head === "sections" && (method === "POST" || method === "PUT")) {
    const { user } = await requirePermission("settings.manage");
    const input = await parseBody(
      req,
      z.object({ page: z.string().min(1).max(120), section: z.string().min(1).max(80), visible: z.boolean() })
    );
    await setSectionVisible(input.page, input.section, input.visible, user.id).catch(migrationHint);
    return ok({ page: input.page, section: input.section, visible: input.visible });
  }

  if (head === "blocks") {
    if (method === "GET") {
      await requirePermission("settings.manage");
      return ok(await listBlocks());
    }
    if (method === "POST" && !second) {
      const { user } = await requirePermission("settings.manage");
      const input = await parseBody(req, blockSchema);
      const last = await prisma.pageBlock.findFirst({ where: { page: input.page }, orderBy: { position: "desc" }, select: { position: true } });
      const created = await prisma.pageBlock
        .create({
          data: { page: input.page, kind: input.kind, text: input.text, href: input.href || null, isPublished: input.isPublished, position: (last?.position ?? 0) + 10 },
        })
        .catch(migrationHint);
      await audit(prisma, {
        actor: user,
        action: "pageblock.created",
        entityType: "page_block",
        entityId: created.id,
        after: sanitizeSnapshot({ page: created.page, kind: created.kind }),
        request: auditRequest(clientInfo(req)),
      }).catch(() => undefined);
      return ok(toBlock(created), 201);
    }
    if ((method === "PATCH" || method === "PUT") && second) {
      await requirePermission("settings.manage");
      const input = await parseBody(
        req,
        z.object({
          kind: z.enum(BLOCK_KINDS).optional(),
          text: z.string().trim().min(1).max(2000).optional(),
          href: z.string().trim().max(300).nullable().optional(),
          isPublished: z.boolean().optional(),
          position: z.coerce.number().int().min(0).max(9999).optional(),
        })
      );
      const updated = await prisma.pageBlock
        .update({ where: { id: second }, data: { ...input, ...(input.href !== undefined ? { href: input.href || null } : {}) } })
        .catch(migrationHint);
      return ok(toBlock(updated));
    }
    if (method === "DELETE" && second) {
      await requirePermission("settings.manage");
      await prisma.pageBlock.delete({ where: { id: second } }).catch(migrationHint);
      return ok({ id: second, deleted: true });
    }
    throw badRequest("Unsupported block request.");
  }

  if (head === "assets" && method === "GET" && !second) {
    await requirePermission("settings.manage");
    const rows = await prisma.siteAsset.findMany({ select: { slot: true, mimeType: true, updatedAt: true } }).catch(() => []);
    return ok({ slots: rows.map((row) => ({ slot: row.slot, mimeType: row.mimeType, updatedAt: row.updatedAt.toISOString() })) });
  }

  if (head === "assets" && second) {
    const slot = second;
    if (!(ASSET_SLOTS as readonly string[]).includes(slot)) throw notFound("Unknown brand slot.");
    if (method === "POST" || method === "PUT") {
      const { user } = await requirePermission("settings.manage");
      const input = await parseBody(req, z.object({ dataUrl: z.string().min(32).max(6_000_000) }));
      const { mimeType, bytes } = parseAssetDataUrl(input.dataUrl);
      const saved = await prisma.siteAsset
        .upsert({
          where: { slot },
          create: { slot, mimeType, bytes, updatedById: user.id },
          update: { mimeType, bytes, updatedById: user.id },
        })
        .catch(migrationHint);
      return ok({ slot, updatedAt: saved.updatedAt.toISOString() });
    }
    if (method === "DELETE") {
      await requirePermission("settings.manage");
      await prisma.siteAsset.deleteMany({ where: { slot } }).catch(migrationHint);
      return ok({ slot, deleted: true });
    }
  }

  throw badRequest("Unsupported site editor request.");
}
