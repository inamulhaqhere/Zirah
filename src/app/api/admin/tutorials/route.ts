import { z } from "zod";
import { withApi, parseBody } from "@/lib/api/handler";
import { clientInfo, jsonResponse } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { tutorialCreateSchema } from "@/lib/validation/admin";
import { createTutorial, listTutorials } from "@/lib/services/tutorials";

const listQuery = z.object({
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
});

export const GET = withApi(async (req) => {
  await requirePermission("settings.manage");
  const url = new URL(req.url);
  const query = listQuery.parse(Object.fromEntries(url.searchParams));
  return jsonResponse({ data: await listTutorials(query) });
});

export const POST = withApi(async (req) => {
  const { user } = await requirePermission("settings.manage");
  const body = await parseBody(req, tutorialCreateSchema);
  return jsonResponse({ data: await createTutorial(user, body, clientInfo(req)) }, 201);
});
