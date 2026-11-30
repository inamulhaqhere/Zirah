import { withApi } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { resetUserPassword } from "@/lib/services/admin-users";


export const POST = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("users.manage");
  // The temporary password is returned here once and is never stored or logged in clear text.
  return jsonResponse({ data: await resetUserPassword(user, await pathParam(ctx), undefined, clientInfo(req)) });
});
