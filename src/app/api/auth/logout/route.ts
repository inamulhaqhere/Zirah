import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/handler";
import { clientInfo } from "@/lib/api/request";
import { requireSession } from "@/lib/rbac/guard";
import { clearSessionCookie } from "@/lib/auth/cookies";
import { logout } from "@/lib/services/auth-login";


export const POST = withApi(async (req) => {
  const session = await requireSession();
  await logout(session.token, session.user, clientInfo(req));
  await clearSessionCookie();
  return new NextResponse(null, { status: 204 });
});
