// Runs before every matched request.
//
// Sends a signed-out visitor away from /portal and /admin immediately, so they see the
// login form instead of a page that has to load data before it can say "sign in".
// This only looks for the session cookie; every page and API route still verifies the
// session and its permissions themselves.
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "zirah_session";

/** Pages that need a session before anything is rendered. */
const GUARDED_PREFIXES = ["/portal", "/admin", "/preview"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (GUARDED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    if (!request.cookies.get(SESSION_COOKIE)?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  // Static assets and images never need the guard.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand|images|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|txt|xml)$).*)"],
};
