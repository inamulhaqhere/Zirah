import { withApi } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { requireSession } from "@/lib/rbac/guard";
import { ensureBaseData } from "@/lib/db/seed-base";
import { ALL_PERMISSION_KEYS } from "@/lib/rbac/permissions";
import { sessionPublicUser } from "@/lib/services/auth-shared";


export const GET = withApi(async () => {
  await ensureBaseData();
  const { user } = await requireSession();
  const permissions = user.roleKey === "SUPER_ADMIN" ? [...ALL_PERMISSION_KEYS] : [...new Set([...user.rolePermissionKeys, ...user.extraPermissionKeys])];
  return jsonResponse({ user: sessionPublicUser(user), permissions, divisionIds: user.divisionIds });
});
