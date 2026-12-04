// Staff download of an applicant attachment, scoped to the divisions the reviewer may see.
import type { NextRequest } from "next/server";
import { withApi } from "@/lib/api/handler";
import { requireSession } from "@/lib/rbac/guard";
import { applicationDocumentForStaff } from "@/lib/services/admissions";

type Ctx = { params: Promise<{ id: string; documentId: string }> };

export const GET = withApi(async (_req: NextRequest, ctx: Ctx) => {
  const { user } = await requireSession();
  const { id, documentId } = await ctx.params;
  const doc = await applicationDocumentForStaff(user, id, documentId);
  const inline = doc.mimeType.startsWith("image/") || doc.mimeType === "application/pdf";
  return new Response(new Uint8Array(doc.bytes), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${doc.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
