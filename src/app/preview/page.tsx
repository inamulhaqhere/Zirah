import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Eye, SlidersHorizontal } from "lucide-react";
import { requirePage } from "@/lib/rbac/guard";
import { getHiddenSections, getPreviewContent } from "@/lib/services/site-content";
import { HomeComposition } from "@/components/public/home-composition";
import { DraftActions } from "./draft-actions";

export const instant = false;

export const metadata: Metadata = {
  title: "Draft preview · Zirah Academy",
  robots: { index: false, follow: false },
};

/** Unframed render of the home page as it would look with the pending drafts applied. */
export default async function PreviewPage() {
  await requirePage({ anyPermission: ["settings.manage"], loginPath: "/admin/login" });
  const [preview, hidden] = await Promise.all([getPreviewContent(), getHiddenSections()]);
  const pending = Object.keys(preview.draft).length;

  return (
    <div className="min-h-screen bg-paper">
      <div className="sticky top-0 z-50 border-b border-emerald-900/30 bg-[#10231d] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-200">
            <Eye className="size-3.5" aria-hidden /> Draft preview
          </span>
          <p className="text-xs text-white/75">
            {pending > 0 ? `${pending} unpublished change${pending === 1 ? "" : "s"} shown here.` : "Nothing staged — this is the published site."} Visitors keep seeing the published copy.
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <DraftActions pending={pending} />
            <Link href="/" className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-2.5 py-1.5 text-xs font-medium hover:bg-white/10">
              <ArrowLeft className="size-3.5" aria-hidden /> Back to the site
            </Link>
            <Link href="/admin/content" className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-2.5 py-1.5 text-xs font-medium hover:bg-white/10">
              <SlidersHorizontal className="size-3.5" aria-hidden /> Form editor
            </Link>
          </div>
        </div>
      </div>

      <main id="main-content" tabIndex={-1} className="outline-none">
        <HomeComposition copy={preview.copy} hidden={hidden} />
      </main>
    </div>
  );
}
