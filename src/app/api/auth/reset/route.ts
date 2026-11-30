import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { resetSchema } from "@/lib/validation/auth";
import { resetPassword } from "@/lib/services/auth-password";


export const POST = withApi(
  async (req) => {
    const body = await parseBody(req, resetSchema);
    await resetPassword(body.token, body.password, clientInfo(req));
    return jsonResponse({ ok: true });
  },
  { rateLimit: { limit: 10, windowMs: 15 * 60 * 1000, key: () => "reset" } },
);
