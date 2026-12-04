// Read or remove one attachment on a draft application, authorised by the resume token.
import type { NextRequest } from "next/server";
import { withApi } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { applicationDocumentForApplicant, removeApplicationDocument } from "@/lib/services/admissions";

type Ctx = { params: Promise<{ token: string; documentId: string }> };

export const GET = withApi(async (_req: NextRequest, ctx: Ctx) => {
  const { token, documentId } = await ctx.params;
  const doc = await applicationDocumentForApplicant(token, documentId);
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

export const DELETE = withApi(async (_req: NextRequest, ctx: Ctx) => {
  const { token, documentId } = await ctx.params;
  await removeApplicationDocument(token, documentId);
  return jsonResponse({ ok: true });
});
