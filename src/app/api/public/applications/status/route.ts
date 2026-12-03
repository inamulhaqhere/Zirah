// Status lookup without the emailed resume link: reference number plus the email it was filed under.
import { z } from "zod";
import { withApi, parseBody } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { emailField } from "@/lib/validation/auth";
import { applicationReferenceField } from "@/lib/validation/admissions";
import { applicationStatusByReference } from "@/lib/services/admissions";

const statusLookupSchema = z.object({ reference: applicationReferenceField, email: emailField }).strict();

export const POST = withApi(
  async (req) => {
    const input = await parseBody(req, statusLookupSchema);
    return jsonResponse(await applicationStatusByReference(input.reference, input.email));
  },
  { rateLimit: { limit: 10, windowMs: 60 * 60 * 1000, key: () => "apply-status" } },
);
