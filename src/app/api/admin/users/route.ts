import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, listSchema, parseList } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { createUserSchema, userListShape } from "@/lib/validation/admin";
import { createUser, listUsers } from "@/lib/services/admin-users";


export const GET = withApi(async (req) => {
  const { user } = await requirePermission("users.view");
  return jsonResponse(await listUsers(user, parseList(req, listSchema(userListShape))));
});

export const POST = withApi(async (req) => {
  const { user } = await requirePermission("users.manage");
  const body = await parseBody(req, createUserSchema);
  return jsonResponse({ data: await createUser(user, body, clientInfo(req)) }, 201);
});
