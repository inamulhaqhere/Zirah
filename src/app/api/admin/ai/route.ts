import { withApi } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { listAiSettings } from "@/lib/services/admin-ai";


export const GET = withApi(async () => {
  await requirePermission("ai.manage");
  return jsonResponse({ data: await listAiSettings() });
});
