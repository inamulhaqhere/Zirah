import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { inquiryStatusSchema } from "@/lib/validation/admin";
import { updateInquiryStatus } from "@/lib/services/admin-inquiries";


export const PATCH = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("inquiries.manage");
  const body = await parseBody(req, inquiryStatusSchema);
  return jsonResponse({ data: await updateInquiryStatus(user, await pathParam(ctx), body.status, body.note, clientInfo(req)) });
});
