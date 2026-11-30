// Compact REST mounting: one catch-all route file per domain, dispatch in the service layer.
import type { NextRequest } from "next/server";
import { withApi } from "./handler";

export type RouteCtx = { params: Promise<{ path?: string[] }> };
export type Dispatch = (method: string, req: NextRequest, path: string[]) => Promise<Response>;

export function restRoutes(dispatch: Dispatch) {
  const make = (method: string) =>
    withApi(async (req: NextRequest, ctx: RouteCtx) => {
      const { path = [] } = await ctx.params;
      return dispatch(method, req, path);
    });
  return { GET: make("GET"), POST: make("POST"), PUT: make("PUT"), PATCH: make("PATCH"), DELETE: make("DELETE") };
}

export function clientIp(req: NextRequest): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}
