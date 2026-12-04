// Attachments for one draft application. The resume token in the path is the credential: the applicant
// has no account yet, and nobody else can guess it.
import type { NextRequest } from "next/server";
import { withApi, badRequest } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { addApplicationDocument } from "@/lib/services/admissions";
import { isAttachmentKind } from "@/lib/apply-document-slots";

type Ctx = { params: Promise<{ token: string }> };

export const POST = withApi(
  async (req: NextRequest, ctx: Ctx) => {
    const { token } = await ctx.params;
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw badRequest("Attach a file.");
    const kind = form.get("kind");
    if (!isAttachmentKind(kind)) throw badRequest("Unknown document slot.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    return jsonResponse(
      await addApplicationDocument({
        token,
        kind,
        fileName: file.name,
        mimeType: file.type,
        bytes,
      }),
      201,
    );
  },
  { rateLimit: { limit: 30, windowMs: 60 * 60 * 1000, key: () => "apply-documents" } },
);
