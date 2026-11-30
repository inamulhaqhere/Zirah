import { withApi } from "@/lib/api/handler";
import { jsonResponse, listSchema, parseList } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { auditListShape } from "@/lib/validation/admin";
import { listAudit } from "@/lib/services/admin-audit";


export const GET = withApi(async (req) => {
  const { user } = await requirePermission("audit.view");
  return jsonResponse(await listAudit(user, parseList(req, listSchema(auditListShape))));
});
