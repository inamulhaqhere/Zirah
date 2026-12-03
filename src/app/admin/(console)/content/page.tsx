import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { SiteEditor } from "@/components/portal/admin/site-editor";
import { CONTENT_FIELDS, SECTION_CATALOGUE, getHiddenSections, getSiteContent, listBlocks, ASSET_SLOTS, getAsset } from "@/lib/services/site-content";

export const metadata: Metadata = { title: "Site editor · Admin" };

export default async function AdminContentPage() {
  await requireAdminPage("/admin/content");
  const [content, hidden, blocks, assets] = await Promise.all([
    getSiteContent(),
    getHiddenSections(),
    listBlocks(),
    Promise.all(ASSET_SLOTS.map(async (slot) => ({ slot, asset: await getAsset(slot) }))),
  ]);

  return (
    <PortalPage
      title="Site editor"
      description="Change the public site without a developer: wording, which sections show, extra blocks and your own logo."
      breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Site editor" }]}
    >
      <SiteEditor
        fields={CONTENT_FIELDS}
        content={content}
        sections={SECTION_CATALOGUE}
        hidden={[...hidden]}
        blocks={blocks}
        assets={assets
          .filter((entry) => entry.asset)
          .map((entry) => ({ slot: entry.slot, mimeType: entry.asset!.mimeType, updatedAt: entry.asset!.updatedAt.toISOString() }))}
      />
    </PortalPage>
  );
}
