import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { aiSettingSchema } from "@/lib/validation/admin";
import { updateAiSetting } from "@/lib/services/admin-ai";


export const PUT = withApi(async (req, ctx: { params: Promise<{ key: string }> }) => {
  const { user } = await requirePermission("ai.manage");
  const body = await parseBody(req, aiSettingSchema);
  return jsonResponse({ data: await updateAiSetting(user, await pathParam(ctx, "key"), body, clientInfo(req)) });
});
