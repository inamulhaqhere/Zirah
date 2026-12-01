// Runs before every matched request.
//
// Two jobs, neither of which can replace a server-side check:
//   1. Send a signed-out visitor away from /portal and /admin immediately, so they see the
//      login form instead of a page that has to load data before it can say "sign in".
//      This only looks for the session cookie; every page and API route still verifies the
//      session and its permissions themselves.
//   2. Choose the visitor's language on their first visit — region first, then browser —
//      and remember it in a cookie. The URL never changes, so links stay shareable.
import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, isLocale, resolveLocale } from "@/lib/i18n/locale";

const SESSION_COOKIE = "zirah_session";

/** Pages that need a session before anything is rendered. */
const GUARDED_PREFIXES = ["/portal", "/admin"];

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

  const response = NextResponse.next();

  if (!isLocale(request.cookies.get(LOCALE_COOKIE)?.value)) {
    const locale = resolveLocale({
      country: request.headers.get("x-vercel-ip-country"),
      acceptLanguage: request.headers.get("accept-language"),
    });
    response.cookies.set(LOCALE_COOKIE, locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  // Static assets and images never need either job.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand|images|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|txt|xml)$).*)"],
};
