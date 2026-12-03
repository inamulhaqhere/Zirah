// Server-side API client for server components: forwards the incoming cookies, never caches.
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { readJson, unwrapData, withQuery, type QueryValue } from "./api";
import { ApiFetchError, apiErrorFromResponse, networkError } from "./api-error";

/**
 * Origin the server calls the API on. In order: `INTERNAL_API_ORIGIN`, the
 * forwarded host of the current request, `NEXT_PUBLIC_APP_URL`, then localhost.
 */
export async function apiOrigin(): Promise<string> {
  const configured = process.env.INTERNAL_API_ORIGIN?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? (/^localhost|127\.0\.0\.1/.test(host) ? "http" : "https");
    return `${proto}://${host}`;
  }
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/**
 * GET with the visitor's session cookie (`cache: "no-store"`). Removes the
 * `{ data }` envelope and throws `ApiFetchError` on non-2xx. An expired session
 * (401) sends the visitor to the login page.
 */
export async function apiGet<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
  return unwrapData<T>(await apiGetRaw<T>(path, query));
}

/** Like `apiGet`, but keeps the `{ data, total, page, pageSize }` envelope. */
export async function apiGetRaw<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
  // Every read here is per-user (it carries the session cookie), so the render
  // cannot be prerendered. Without this, a page that fetches before its first
  // Suspense boundary logs "uncached data during prerendering" on every visit.
  await connection();
  const [store, origin] = await Promise.all([cookies(), apiOrigin()]);
  const cookie = store
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  let response: Response;
  try {
    response = await fetch(new URL(withQuery(path, query), origin).toString(), {
      headers: { cookie, accept: "application/json" },
      cache: "no-store",
    });
  } catch (err) {
    throw networkError(err);
  }
  if (response.status === 401) redirect("/login");
  if (!response.ok) {
    const text = await response.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = undefined;
    }
    throw apiErrorFromResponse(response.status, body);
  }
  return readJson<T>(response);
}

export type Loaded<T> = { ok: true; data: T } | { ok: false; error: ApiFetchError };

/**
 * `apiGet` that returns instead of throwing, so a page can render its error state.
 * A 401 still redirects to the login page.
 */
export async function load<T>(path: string, query?: Record<string, QueryValue>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await apiGet<T>(path, query) };
  } catch (err) {
    if (err instanceof ApiFetchError) return { ok: false, error: err };
    throw err;
  }
}

/** `load` that keeps the `{ data, total, page, pageSize }` envelope. */
export async function loadRaw<T>(path: string, query?: Record<string, QueryValue>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await apiGetRaw<T>(path, query) };
  } catch (err) {
    if (err instanceof ApiFetchError) return { ok: false, error: err };
    throw err;
  }
}

/**
 * The signed-in user (or null), read once per request: the layout and every
 * page on it share the same session lookup. Must run inside a Suspense boundary.
 */
export const sessionUser = cache(async () => {
  // Session lookups read the clock (permission and session expiry), so the render
  // must be per request: prerendering would freeze "now" and Next rejects the value.
  await connection();
  return (await getCurrentSession())?.user ?? null;
});

/** Signed-in user, or a redirect to the login page. */
export async function requireUser(): Promise<NonNullable<Awaited<ReturnType<typeof sessionUser>>>> {
  const user = await sessionUser();
  if (!user) redirect("/login");
  return user;
}
