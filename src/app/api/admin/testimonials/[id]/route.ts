import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { testimonialUpdateSchema } from "@/lib/validation/admin";
import { deleteTestimonial, updateTestimonial } from "@/lib/services/testimonials";


export const PATCH = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("settings.manage");
  const body = await parseBody(req, testimonialUpdateSchema);
  return jsonResponse({ data: await updateTestimonial(user, await pathParam(ctx), body, clientInfo(req)) });
});

export const DELETE = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("settings.manage");
  await deleteTestimonial(user, await pathParam(ctx), clientInfo(req));
  return jsonResponse({ data: null });
});
