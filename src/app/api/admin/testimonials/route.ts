import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { testimonialCreateSchema } from "@/lib/validation/admin";
import { createTestimonial, listTestimonials } from "@/lib/services/testimonials";


export const GET = withApi(async () => {
  await requirePermission("settings.manage");
  return jsonResponse({ data: await listTestimonials() });
});

export const POST = withApi(async (req) => {
  const { user } = await requirePermission("settings.manage");
  const body = await parseBody(req, testimonialCreateSchema);
  return jsonResponse({ data: await createTestimonial(user, body, clientInfo(req)) }, 201);
});
