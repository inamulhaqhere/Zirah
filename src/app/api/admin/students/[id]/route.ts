import { withApi } from "@/lib/api/handler";
import { jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { studentDossier } from "@/lib/services/admin-students";

export const GET = withApi(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requirePermission("progress.view");
  return jsonResponse({ data: await studentDossier(user, await pathParam(ctx)) });
});
