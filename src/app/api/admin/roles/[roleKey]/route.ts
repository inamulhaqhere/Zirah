import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { setRolePermissionsSchema } from "@/lib/validation/admin";
import { setRolePermissions } from "@/lib/services/admin-roles";


export const PUT = withApi(async (req, ctx: { params: Promise<{ roleKey: string }> }) => {
  const { user } = await requirePermission("staff.permissions");
  const body = await parseBody(req, setRolePermissionsSchema);
  return jsonResponse({ data: await setRolePermissions(user, await pathParam(ctx, "roleKey"), body.permissionKeys, clientInfo(req)) });
});
