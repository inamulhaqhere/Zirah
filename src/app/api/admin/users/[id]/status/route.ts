import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { userStatusSchema } from "@/lib/validation/admin";
import { setUserStatus } from "@/lib/services/admin-users";


export const POST = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("users.manage");
  const body = await parseBody(req, userStatusSchema);
  return jsonResponse({ data: await setUserStatus(user, await pathParam(ctx), body.status, body.reason, clientInfo(req)) });
});
