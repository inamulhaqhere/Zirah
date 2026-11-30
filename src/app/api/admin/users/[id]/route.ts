import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { updateUserSchema } from "@/lib/validation/admin";
import { updateUser } from "@/lib/services/admin-users";


export const PATCH = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("users.manage");
  const body = await parseBody(req, updateUserSchema);
  return jsonResponse({ data: await updateUser(user, await pathParam(ctx), body, clientInfo(req)) });
});
