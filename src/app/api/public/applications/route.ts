import { withApi, parseBody } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { startApplicationSchema } from "@/lib/validation/admissions";
import { startApplication } from "@/lib/services/admissions";

export const POST = withApi(
  async (req) => jsonResponse(await startApplication(await parseBody(req, startApplicationSchema)), 201),
  { rateLimit: { limit: 10, windowMs: 60 * 60 * 1000, key: () => "apply-start" } },
);
