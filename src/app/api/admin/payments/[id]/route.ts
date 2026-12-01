import { withApi } from "@/lib/api/handler";
import { jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { reviewPayment } from "@/lib/services/admin-payments";

export const PATCH = withApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("payments.record");
  return jsonResponse({ data: await reviewPayment(req, await pathParam(ctx), user) });
});
