import { withApi } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { listDivisions } from "@/lib/services/admin-divisions";


export const GET = withApi(async () => {
  const { user } = await requirePermission("divisions.view");
  const data = await listDivisions(user);
  return jsonResponse({ data, total: data.length });
});
