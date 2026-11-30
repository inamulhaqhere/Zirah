import { z } from "zod";
import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { updateSetting } from "@/lib/services/admin-settings";


// `value` is validated per settings key inside the service (attendance.policy, platform).
const bodySchema = z.object({ value: z.unknown() }).strict();

export const PUT = withApi(async (req, ctx: { params: Promise<{ key: string }> }) => {
  const { user } = await requirePermission("settings.manage");
  const body = await parseBody(req, bodySchema);
  return jsonResponse({ data: await updateSetting(user, await pathParam(ctx, "key"), body.value, clientInfo(req)) });
});
