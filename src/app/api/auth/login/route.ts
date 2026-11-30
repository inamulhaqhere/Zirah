import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { loginSchema } from "@/lib/validation/auth";
import { login } from "@/lib/services/auth-login";
import { setSessionCookie } from "@/lib/auth/cookies";


export const POST = withApi(async (req) => {
  const body = await parseBody(req, loginSchema);
  const { user, token, expiresAt } = await login(body, clientInfo(req));
  await setSessionCookie(token, expiresAt);
  return jsonResponse({ user });
});
