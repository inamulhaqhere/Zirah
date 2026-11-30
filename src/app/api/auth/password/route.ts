import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { changePasswordSchema } from "@/lib/validation/auth";
import { changePassword } from "@/lib/services/auth-password";
import { requirePermission } from "@/lib/rbac/guard";
import { setSessionCookie } from "@/lib/auth/cookies";


export const PATCH = withApi(async (req) => {
  const { user } = await requirePermission("profile.own");
  const body = await parseBody(req, changePasswordSchema);
  const { token, expiresAt } = await changePassword(user, body, clientInfo(req));
  await setSessionCookie(token, expiresAt);
  return jsonResponse({ ok: true });
});
