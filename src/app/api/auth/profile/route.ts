import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { profileSchema } from "@/lib/validation/auth";
import { updateProfile } from "@/lib/services/auth-profile";
import { requirePermission } from "@/lib/rbac/guard";


export const PATCH = withApi(async (req) => {
  const { user } = await requirePermission("profile.own");
  const body = await parseBody(req, profileSchema);
  return jsonResponse({ user: await updateProfile(user.id, body, clientInfo(req)) });
});
