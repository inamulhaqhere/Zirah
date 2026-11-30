import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { registerSchema } from "@/lib/validation/auth";
import { register } from "@/lib/services/auth-register";


export const POST = withApi(
  async (req) => {
    const body = await parseBody(req, registerSchema);
    const result = await register(body, clientInfo(req));
    return jsonResponse({ user: result.user, invited: result.invited }, 201);
  },
  { rateLimit: { limit: 10, windowMs: 60 * 60 * 1000, key: () => "register" } },
);
