import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, listSchema, parseList } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { createInvitationSchema, invitationListShape } from "@/lib/validation/admin";
import { createInvitation, listInvitations } from "@/lib/services/admin-invitations";


export const GET = withApi(async (req) => {
  const { user } = await requirePermission("users.view");
  return jsonResponse(await listInvitations(user, parseList(req, listSchema(invitationListShape))));
});

export const POST = withApi(async (req) => {
  const { user } = await requirePermission("staff.invite");
  const body = await parseBody(req, createInvitationSchema);
  // inviteUrl is part of this response only; the database keeps the token hash.
  return jsonResponse({ data: await createInvitation(user, body, clientInfo(req)) }, 201);
});
