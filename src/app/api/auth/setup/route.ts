import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { setupSchema } from "@/lib/validation/auth";
import { getSetupStatus, setupSuperAdmin } from "@/lib/services/auth-setup";
import { setSessionCookie } from "@/lib/auth/cookies";


/** Lets the setup page know whether the bootstrap form should be shown. */
export const GET = withApi(async () => jsonResponse(await getSetupStatus()));

export const POST = withApi(
  async (req) => {
    const body = await parseBody(req, setupSchema);
    const { user, token, expiresAt } = await setupSuperAdmin(body, clientInfo(req));
    await setSessionCookie(token, expiresAt);
    return jsonResponse({ user }, 201);
  },
  { rateLimit: { limit: 5, windowMs: 15 * 60 * 1000, key: () => "setup" } },
);
