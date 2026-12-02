import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse, pathParam } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { tutorialUpdateSchema } from "@/lib/validation/admin";
import { deleteTutorial, getTutorial, updateTutorial } from "@/lib/services/tutorials";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi(async (_req, ctx: Ctx) => {
  await requirePermission("settings.manage");
  return jsonResponse({ data: await getTutorial(await pathParam(ctx)) });
});

export const PATCH = withApi(async (req, ctx: Ctx) => {
  const { user } = await requirePermission("settings.manage");
  const body = await parseBody(req, tutorialUpdateSchema);
  return jsonResponse({ data: await updateTutorial(user, await pathParam(ctx), body, clientInfo(req)) });
});

export const DELETE = withApi(async (req, ctx: Ctx) => {
  const { user } = await requirePermission("settings.manage");
  await deleteTutorial(user, await pathParam(ctx), clientInfo(req));
  return jsonResponse({ data: null });
});
