// Staff admissions queue: list, detail, decision and convert-to-enrolled.
import { NextResponse } from "next/server";
import type { ApplicationStatus } from "@prisma/client";
import { withApi, parseBody, badRequest } from "@/lib/api/handler";
import { jsonResponse, pathParam } from "@/lib/api/request";
import { requireAnyPermission, requirePermission } from "@/lib/rbac/guard";
import { decisionSchema, documentReviewSchema } from "@/lib/validation/admissions";
import {
  admissionsFunnel,
  applicationDetail,
  convertApplicationToStudent,
  decideApplication,
  listApplications,
  requestMissingDocuments,
  setDocumentReview,
} from "@/lib/services/admissions";

export const GET = withApi(
  async (req, ctx: { params: Promise<{ path?: string[] }> }) => {
    const { user } = await requirePermission("inquiries.manage");
    const path = (await ctx.params).path ?? [];
    if (path[0] === "funnel") return jsonResponse(await admissionsFunnel(Number(req.nextUrl.searchParams.get("days") ?? 30)));
    if (path.length === 1) return jsonResponse(await applicationDetail(user, path[0]));
    const params = req.nextUrl.searchParams;
    const status = (params.get("status") ?? undefined) as ApplicationStatus | "ALL" | undefined;
    return jsonResponse(
      await listApplications(user, {
        status,
        q: params.get("q") ?? undefined,
        page: Number(params.get("page") ?? 1),
      }),
    );
  },
  { rateLimit: { limit: 120, windowMs: 60 * 1000, key: () => "admin-applications" } },
);

export const POST = withApi(
  async (req, ctx: { params: Promise<{ path?: string[] }> }) => {
    const path = (await ctx.params).path ?? [];
    if (path[0] === "funnel") return NextResponse.json({ error: { code: "bad_request", message: "Use GET." } }, { status: 405 });
    if (!path[0]) throw badRequest("Missing application id.");
    const id = await pathParam(ctx as { params: Promise<{ id: string }> });

    if (path[1] === "decision") {
      const { user } = await requireAnyPermission(["students.enroll", "inquiries.manage"]);
      const body = await parseBody(req, decisionSchema);
      return jsonResponse(await decideApplication(user, id, body));
    }
    if (path[1] === "convert") {
      const { user } = await requireAnyPermission(["students.enroll", "inquiries.manage"]);
      return jsonResponse(await convertApplicationToStudent(user, id), 201);
    }
    if (path[1] === "documents" && path[2] && path[3] === "review") {
      const { user } = await requirePermission("inquiries.manage");
      const body = await parseBody(req, documentReviewSchema);
      return jsonResponse(await setDocumentReview({ user, applicationId: id, documentId: path[2], checked: body.checked, note: body.note }));
    }
    if (path[1] === "request-documents") {
      const { user } = await requirePermission("inquiries.manage");
      return jsonResponse(await requestMissingDocuments({ user, applicationId: id }));
    }
    throw badRequest("Unknown admissions action.");
  },
);
