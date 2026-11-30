import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { divisionAccessSchema } from "@/lib/validation/admin";
import { setUserDivisionAccess } from "@/lib/services/admin-users";


export const POST = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("staff.permissions");
  const body = await parseBody(req, divisionAccessSchema);
  return jsonResponse({ data: await setUserDivisionAccess(user, await pathParam(ctx), body.divisionIds, body.reason, clientInfo(req)) });
});
