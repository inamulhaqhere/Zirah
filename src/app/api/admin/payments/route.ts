import { withApi } from "@/lib/api/handler";
import { jsonResponse, listSchema, parseList } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { paymentListShape } from "@/lib/validation/admin";
import { listPayments } from "@/lib/services/admin-payments";


export const GET = withApi(async (req) => {
  const { user } = await requirePermission("payments.record");
  return jsonResponse(await listPayments(user, parseList(req, listSchema(paymentListShape))));
});
