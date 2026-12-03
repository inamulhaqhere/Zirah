// One application addressed by its resume token: read the draft, save a step, or submit.
import type { NextRequest } from "next/server";
import { withApi, badRequest } from "@/lib/api/handler";
import { jsonResponse } from "@/lib/api/request";
import { saveStepSchema, submitApplicationSchema } from "@/lib/validation/admissions";
import { resumeApplication, saveApplicationStep, submitApplication } from "@/lib/services/admissions";

type Ctx = { params: Promise<{ token: string }> };

export const GET = withApi(
  async (req: NextRequest, ctx: Ctx) => {
    const { token } = await ctx.params;
    const sessionKey = req.nextUrl.searchParams.get("sk") ?? undefined;
    return jsonResponse(await resumeApplication(token, sessionKey));
  },
  { rateLimit: { limit: 60, windowMs: 60 * 60 * 1000, key: () => "apply-read" } },
);

export const PATCH = withApi(
  async (req: NextRequest, ctx: Ctx) => {
    const { token } = await ctx.params;
    const body = saveStepSchema.parse({ ...(await req.json().catch(() => null)), token });
    return jsonResponse(await saveApplicationStep(body));
  },
  { rateLimit: { limit: 60, windowMs: 60 * 60 * 1000, key: () => "apply-save" } },
);

export const POST = withApi(
  async (req: NextRequest, ctx: Ctx) => {
    const { token } = await ctx.params;
    const raw = await req.json().catch(() => null);
    if (!raw || typeof raw !== "object") throw badRequest("Request body must be valid JSON.");
    const body = submitApplicationSchema.parse({ ...raw, token });
    return jsonResponse(await submitApplication(body));
  },
  { rateLimit: { limit: 10, windowMs: 60 * 60 * 1000, key: () => "apply-submit" } },
);
