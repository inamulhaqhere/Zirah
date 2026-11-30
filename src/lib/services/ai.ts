// AI foundations. Nothing is faked: features stay disabled until an administrator configures a provider,
// and no provider adapter ships with this build, so runs are refused with an explicit, auditable response.
import { z } from "zod";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { requirePermission, requireSession } from "@/lib/rbac/guard";
import { ok, notFound, ApiError } from "@/lib/api/handler";
import { parseBody } from "@/lib/api/handler";

export const AI_FEATURES = ["doubt_solver", "content_assistant", "grading_assistant", "admin_chatbot"] as const;

async function featureSetting(key: string) {
  return prisma.aiFeatureSetting.findUnique({ where: { key } });
}

async function refuseRun(featureKey: string, userId: string, reason: "DISABLED" | "FAILED", message: string): Promise<never> {
  await prisma.aiRun.create({
    data: { featureKey, provider: "none", status: reason === "DISABLED" ? "DISABLED" : "FAILED", requestedById: userId, errorMessage: message },
  });
  throw new ApiError(reason === "DISABLED" ? 403 : 501, reason === "DISABLED" ? "feature_disabled" : "provider_not_integrated", message);
}

export async function aiDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second, third] = path;

  if (method === "GET" && head === "features") {
    await requirePermission("ai.manage");
    return ok(await prisma.aiFeatureSetting.findMany({ orderBy: { key: "asc" } }));
  }
  if (method === "GET" && head === "suggestions" && path.length === 1) {
    await requirePermission("ai.manage");
    return ok(await prisma.aiSuggestion.findMany({
      include: { requestedBy: { select: { id: true, firstName: true, lastName: true } }, reviewedBy: { select: { id: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: "desc" }, take: 100,
    }));
  }
  if (method === "POST" && head === "suggestions" && second && third === "review") {
    const { user } = await requirePermission("ai.manage");
    const input = await parseBody(req, z.object({ decision: z.enum(["ACCEPTED", "REJECTED"]) }));
    const suggestion = await prisma.aiSuggestion.findUnique({ where: { id: second } });
    if (!suggestion) throw notFound("Suggestion not found.");
    if (suggestion.status !== "PENDING_REVIEW") throw new ApiError(409, "conflict", "This suggestion has already been reviewed.");
    // Accepting a suggestion records the human decision only; it never changes grades or academic records by itself.
    return ok(await prisma.aiSuggestion.update({
      where: { id: suggestion.id },
      data: { status: input.decision, reviewedById: user.id, reviewedAt: new Date() },
    }));
  }

  if (method === "POST" && second === "run" && AI_FEATURES.includes(head as (typeof AI_FEATURES)[number])) {
    const { user } = await requireSession();
    if (head === "admin_chatbot") await requirePermission("ai.manage");
    if (head === "content_assistant") await requirePermission("courses.create");
    if (head === "grading_assistant") await requirePermission("grades.grade");
    const setting = await featureSetting(head);
    if (!setting?.isEnabled) {
      return refuseRun(head, user.id, "DISABLED", "This AI feature is disabled. An administrator must configure and enable a provider before it can be used.");
    }
    return refuseRun(head, user.id, "FAILED", "No AI provider adapter is integrated in this build. Configure a provider integration before enabling this feature.");
  }

  if (method === "GET" && head === "doubts" && path.length === 1) {
    const { user } = await requireSession();
    return ok(await prisma.doubtThread.findMany({
      where: { studentId: user.id },
      include: { messages: { orderBy: { createdAt: "asc" } }, course: { select: { id: true, title: true } } },
      orderBy: { createdAt: "desc" }, take: 50,
    }));
  }
  if (method === "POST" && head === "doubts" && path.length === 1) {
    const { user } = await requireSession();
    const input = await parseBody(req, z.object({ title: z.string().min(3).max(200), message: z.string().min(3).max(8000), courseId: z.string().optional() }));
    const thread = await prisma.$transaction(async (tx) => {
      const created = await tx.doubtThread.create({ data: { studentId: user.id, title: input.title, courseId: input.courseId ?? null } });
      await tx.doubtMessage.create({ data: { threadId: created.id, role: "student", authorId: user.id, content: input.message } });
      return created;
    });
    const setting = await featureSetting("doubt_solver");
    // No invented answer: the student question is stored and awaits a mentor (or a configured provider).
    return ok({ thread, aiStatus: setting?.isEnabled ? "provider_not_integrated" : "feature_disabled" }, 201);
  }
  if (method === "POST" && head === "doubts" && second && third === "messages") {
    const { user } = await requireSession();
    const input = await parseBody(req, z.object({ content: z.string().min(1).max(8000) }));
    const thread = await prisma.doubtThread.findUnique({ where: { id: second } });
    if (!thread) throw notFound("Thread not found.");
    const own = thread.studentId === user.id;
    if (!own) {
      await requirePermission("feedback.manage");
    }
    return ok(await prisma.doubtMessage.create({
      data: { threadId: thread.id, role: own ? "student" : "mentor", authorId: user.id, content: input.content },
    }), 201);
  }
  throw notFound("Unknown AI endpoint.");
}

export type AiSuggestionInput = Prisma.AiSuggestionCreateInput;
