import { withApi, ok } from "@/lib/api/handler";
import { verifyCertificate } from "@/lib/services/certificates";

export const GET = withApi(async (_req, ctx: { params: Promise<{ certificateId: string }> }) => {
  const { certificateId } = await ctx.params;
  return ok(await verifyCertificate(certificateId));
});
