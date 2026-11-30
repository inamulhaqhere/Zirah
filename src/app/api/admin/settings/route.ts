import { withApi } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { getSettings } from "@/lib/services/admin-settings";


export const GET = withApi(async () => {
  await requirePermission("settings.manage");
  return jsonResponse({ data: await getSettings() });
});
