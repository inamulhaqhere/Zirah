import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { setPermissionsSchema } from "@/lib/validation/admin";
import { getUserPermissions, setUserPermissions } from "@/lib/services/admin-users";


export const GET = withApi(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("users.view");
  return jsonResponse({ data: await getUserPermissions(user, await pathParam(ctx)) });
});

export const PUT = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("staff.permissions");
  const body = await parseBody(req, setPermissionsSchema);
  return jsonResponse({ data: await setUserPermissions(user, await pathParam(ctx), body.permissionKeys, body.reason, clientInfo(req)) });
});
