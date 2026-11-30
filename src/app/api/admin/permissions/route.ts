import { withApi } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { listPermissions } from "@/lib/services/admin-roles";


export const GET = withApi(async () => {
  await requirePermission("roles.view");
  return jsonResponse(await listPermissions());
});
