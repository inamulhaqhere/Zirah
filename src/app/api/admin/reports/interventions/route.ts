import { withApi } from "@/lib/api/handler";
import { jsonResponse, listSchema, parseList } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { reportShape } from "@/lib/validation/admin";
import { reportInterventions } from "@/lib/services/admin-reports";


export const GET = withApi(async (req) => {
  const { user } = await requirePermission("reports.view");
  return jsonResponse({ data: await reportInterventions(user, parseList(req, listSchema(reportShape))) });
});
