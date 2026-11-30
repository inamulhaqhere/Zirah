// Session cookie handling for route handlers (opaque token, options from session.ts).
import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set({ ...sessionCookieOptions(expiresAt), value: token });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set({ ...sessionCookieOptions(new Date(0)), value: "" });
}

export async function readSessionCookie(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}
