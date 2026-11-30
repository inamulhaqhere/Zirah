import { withApi, parseBody } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { publicInquirySchema } from "@/lib/validation/public";
import { createInquiry } from "@/lib/services/admin-inquiries";


export const POST = withApi(
  async (req) => jsonResponse(await createInquiry(await parseBody(req, publicInquirySchema)), 201),
  { rateLimit: { limit: 5, windowMs: 60 * 60 * 1000, key: () => "inquiry" } },
);
