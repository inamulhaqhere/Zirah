import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { updateDivisionSchema } from "@/lib/validation/admin";
import { updateDivision } from "@/lib/services/admin-divisions";


export const PATCH = withApi(async (req, ctx: { params: Promise<{ code: string }> }) => {
  const { user } = await requirePermission("divisions.manage");
  const body = await parseBody(req, updateDivisionSchema);
  return jsonResponse({ data: await updateDivision(user, await pathParam(ctx, "code"), body, clientInfo(req)) });
});
