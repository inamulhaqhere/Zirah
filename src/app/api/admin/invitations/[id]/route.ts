import { withApi } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { revokeInvitation } from "@/lib/services/admin-invitations";


export const DELETE = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("staff.invite");
  return jsonResponse({ data: await revokeInvitation(user, await pathParam(ctx), clientInfo(req)) });
});
