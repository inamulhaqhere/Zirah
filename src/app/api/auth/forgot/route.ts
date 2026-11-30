import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { forgotSchema } from "@/lib/validation/auth";
import { requestPasswordReset } from "@/lib/services/auth-password";


/** Always 202: the response never indicates whether the email is registered. */
export const POST = withApi(
  async (req) => {
    const body = await parseBody(req, forgotSchema);
    await requestPasswordReset(body.email, clientInfo(req));
    return jsonResponse({ accepted: true }, 202);
  },
  { rateLimit: { limit: 5, windowMs: 15 * 60 * 1000, key: () => "forgot" } },
);
