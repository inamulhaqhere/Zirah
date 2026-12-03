import type { NextRequest } from "next/server";
import { withApi, ok } from "@/lib/api/handler";
import { requireSession } from "@/lib/rbac/guard";
import { listLiveAnnouncements } from "@/lib/services/announcements";

export const GET = withApi(async (_req: NextRequest) => {
  const { user } = await requireSession();
  const audience = user.roleKey === "STUDENT" ? "STUDENT" : user.roleKey === "MENTOR" ? "MENTOR" : "ADMIN";
  return ok({ audience, items: await listLiveAnnouncements(audience, 6) });
});
