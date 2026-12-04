// Online checkout: creating a hosted session and settling it from a verified webhook.
// The manual bank-transfer path in student-portal.ts is untouched; both write PaymentRecord and
// both end at activatePaidEnrollment, so staff see one payment history either way.
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { audit } from "@/lib/audit";
import { logEvent } from "@/lib/observability/logger";
import { appUrl } from "@/lib/services/auth-shared";
import type { SessionUser } from "@/lib/rbac/guard";
import { activatePaidEnrollment } from "@/lib/services/academic-admin";
import { sendPaymentReceivedEmail, sendPaymentReminderEmail } from "@/lib/email/messages";
import { activeProvider, activeProviderName } from "@/lib/payments";
import { ProviderError, type VerifiedEvent } from "@/lib/payments/types";
import { NOTIFICATION_TYPES } from "@/lib/services/notifications";
import { ApiError, badRequest, conflict, notFound } from "@/lib/api/handler";

const OPEN_MINUTES = 60;
/** How long a provider may take to report money before the session is treated as abandoned. */
const SETTLE_GRACE_MINUTES = 30;
const REMINDER_AFTER_DAYS = 3;

function money(value: Prisma.Decimal | number | null | undefined): number {
  return Math.round(Number(value ?? 0) * 100) / 100;
}

export type CheckoutAvailability = {
  configured: boolean;
  provider: string | null;
  currency: string;
};

/** What the payments page may show: whether an online button belongs there at all. */
export function checkoutAvailability(currency = process.env.PAYMENT_CURRENCY || "PKR"): CheckoutAvailability {
  return { configured: activeProvider() !== null, provider: activeProviderName(), currency };
}

async function balanceFor(enrollmentId: string, price: number) {
  const settled = await prisma.paymentRecord.aggregate({
    where: { enrollmentId, status: "VERIFIED" },
    _sum: { amount: true },
  });
  return Math.round((price - money(settled._sum.amount)) * 100) / 100;
}

/**
 * Opens (or reuses) a hosted checkout for one enrollment and returns the URL to redirect to.
 * Reusing the OPEN session is deliberate: a double click must not create two payable sessions.
 */
export async function startCheckout(user: SessionUser, enrollmentId: string) {
  const provider = activeProvider();
  if (!provider) throw badRequest("Online payment is not available right now. Use the bank transfer option instead.");

  const enrollment = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, studentId: user.id },
    include: { course: { select: { title: true, price: true, currency: true } } },
  });
  if (!enrollment) throw notFound("Enrollment not found.");
  if (enrollment.status === "WITHDRAWN" || enrollment.status === "REJECTED") throw conflict("This enrollment is closed.");

  const price = money(enrollment.course.price);
  if (price <= 0) throw badRequest("This course has no payment due.");
  const balance = await balanceFor(enrollment.id, price);
  if (balance <= 0) throw conflict("This enrollment is already paid in full.");

  const now = new Date();
  const open = await prisma.checkoutSession.findFirst({
    where: { enrollmentId: enrollment.id, status: "OPEN" },
    orderBy: { createdAt: "desc" },
  });
  if (open && open.expiresAt > now && open.url) {
    return { url: open.url, token: open.token, amount: money(open.amount), currency: open.currency, provider: provider.name };
  }
  if (open) {
    await prisma.checkoutSession.update({ where: { id: open.id }, data: { status: "EXPIRED" } });
  }

  const token = randomBytes(24).toString("base64url");
  const currency = enrollment.course.currency || "PKR";
  const expiresAt = new Date(now.getTime() + OPEN_MINUTES * 60 * 1000);
  const returnTo = `${appUrl()}/portal/student/payments`;

  let created;
  try {
    created = await provider.createCheckout({
      amount: balance,
      currency,
      description: `${enrollment.course.title} — tuition`,
      customerEmail: user.email,
      reference: token,
      successUrl: `${returnTo}?checkout=${token}`,
      cancelUrl: `${returnTo}?checkout=${token}&cancelled=1`,
      expiresAt,
    });
  } catch (error) {
    logEvent("error", "checkout.create_failed", {
      provider: provider.name,
      enrollmentId: enrollment.id,
      error: error instanceof Error ? error.message : String(error),
    });
    if (error instanceof ProviderError) throw new ApiError(502, "provider_error", error.message);
    throw error;
  }

  const session = await prisma.checkoutSession.create({
    data: {
      token,
      provider: provider.name,
      providerSessionId: created.providerSessionId,
      enrollmentId: enrollment.id,
      studentId: user.id,
      amount: balance,
      currency,
      url: created.url,
      expiresAt: created.expiresAt,
    },
  });
  await audit(prisma, {
    actor: user,
    action: "payment.checkout.started",
    entityType: "CheckoutSession",
    entityId: session.id,
    divisionId: enrollment.divisionId,
    subjectUserId: user.id,
    after: { enrollmentId: enrollment.id, amount: balance, currency, provider: provider.name },
  });
  return { url: created.url, token, amount: balance, currency, provider: provider.name };
}

export type CheckoutStatusView = {
  token: string;
  status: "OPEN" | "COMPLETED" | "EXPIRED" | "FAILED" | "CANCELLED";
  amount: number;
  currency: string;
  courseTitle: string;
  failureReason: string | null;
};

/** The return page's view of one session; a student only ever sees their own. */
export async function checkoutStatus(user: SessionUser, token: string): Promise<CheckoutStatusView | null> {
  const session = await prisma.checkoutSession.findFirst({
    where: { token, studentId: user.id },
    include: { enrollment: { include: { course: { select: { title: true } } } } },
  });
  if (!session) return null;
  return {
    token: session.token,
    status: session.status,
    amount: money(session.amount),
    currency: session.currency,
    courseTitle: session.enrollment.course.title,
    failureReason: session.failureReason,
  };
}

export type SettleOutcome = "settled" | "duplicate" | "ignored" | "expired" | "failed" | "unknown_session";

/**
 * Applies one verified provider event. Idempotent at the database level: the unique
 * (provider, eventId) insert is what stops a provider retry from paying an enrollment twice.
 */
export async function settleWebhookEvent(providerName: string, event: VerifiedEvent): Promise<SettleOutcome> {
  let record;
  try {
    record = await prisma.paymentWebhookEvent.create({
      data: {
        provider: providerName,
        eventId: event.eventId,
        type: event.type,
        payload: JSON.parse(JSON.stringify(event.raw ?? {})),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "duplicate";
    throw error;
  }

  try {
    return await applyVerifiedEvent(record.id, providerName, event);
  } catch (error) {
    // Free the event-id row so an authentic provider retry settles instead of hitting "duplicate".
    await prisma.paymentWebhookEvent.delete({ where: { id: record.id } }).catch(() => {});
    throw error;
  }
}

async function applyVerifiedEvent(recordId: string, providerName: string, event: VerifiedEvent): Promise<SettleOutcome> {
  const session = await prisma.checkoutSession.findFirst({
    where: {
      OR: [
        ...(event.providerSessionId ? [{ providerSessionId: event.providerSessionId }] : []),
        ...(event.reference ? [{ token: event.reference }] : []),
      ],
      provider: providerName,
    },
  });
  if (!event.providerSessionId && !event.reference) {
    await prisma.paymentWebhookEvent.update({
      where: { id: recordId },
      data: { status: "IGNORED", error: "Event carries neither a session id nor a reference.", processedAt: new Date() },
    });
    return "unknown_session";
  }

  const finish = async (status: string, error?: string | null) => {
    await prisma.paymentWebhookEvent.update({
      where: { id: recordId },
      data: { status, error: error ?? null, processedAt: new Date(), checkoutSessionId: session?.id ?? null },
    });
  };

  if (!session) {
    await finish("IGNORED", "No checkout session matches this event.");
    logEvent("warn", "payment.webhook.unknown_session", { provider: providerName, eventId: event.eventId });
    return "unknown_session";
  }

  if (event.kind === "other") {
    await finish("IGNORED");
    return "ignored";
  }

  if (event.kind === "expired" || event.kind === "failed") {
    if (session.status === "OPEN") {
      await prisma.checkoutSession.update({
        where: { id: session.id },
        data: { status: event.kind === "expired" ? "EXPIRED" : "FAILED", failureReason: `Reported by ${providerName}.` },
      });
    }
    await finish("PROCESSED");
    return event.kind;
  }

  // kind === "completed"
  if (session.status === "COMPLETED") {
    await finish("IGNORED", "Session already settled.");
    return "duplicate";
  }
  if (session.status !== "OPEN") {
    await finish("IGNORED", `Session is ${session.status.toLowerCase()}.`);
    return "ignored";
  }
  if (session.expiresAt.getTime() + SETTLE_GRACE_MINUTES * 60 * 1000 < Date.now()) {
    await prisma.checkoutSession.update({
      where: { id: session.id },
      data: { status: "EXPIRED", failureReason: "Paid after the session expired; refund is due." },
    });
    await finish("FAILED", "Late payment after expiry.");
    logEvent("warn", "payment.webhook.late", { provider: providerName, sessionId: session.id });
    return "expired";
  }
  if (
    (typeof event.amount === "number" && Math.abs(event.amount - money(session.amount)) > 0.01) ||
    (event.currency && event.currency.toUpperCase() !== session.currency.toUpperCase())
  ) {
    await prisma.checkoutSession.update({
      where: { id: session.id },
      data: {
        status: "FAILED",
        failureReason: `Provider reported ${event.amount ?? "?"} ${event.currency ?? ""}, expected ${money(session.amount)} ${session.currency}.`,
      },
    });
    await finish("FAILED", "Amount or currency mismatch.");
    logEvent("error", "payment.webhook.amount_mismatch", {
      provider: providerName,
      sessionId: session.id,
      reported: { amount: event.amount, currency: event.currency },
      expected: { amount: money(session.amount), currency: session.currency },
    });
    return "failed";
  }

  const student = await prisma.user.findUnique({
    where: { id: session.studentId },
    select: { email: true, firstName: true },
  });
  const enrolledCourse = await prisma.enrollment.findUnique({
    where: { id: session.enrollmentId },
    select: { course: { select: { title: true } } },
  });

  await prisma.$transaction(async (tx) => {
    const payment = await tx.paymentRecord.create({
      data: {
        enrollmentId: session.enrollmentId,
        studentId: session.studentId,
        amount: session.amount,
        currency: session.currency,
        provider: "EXTERNAL_GATEWAY",
        providerReference: event.providerSessionId ?? session.providerSessionId,
        status: "VERIFIED",
        verifiedAt: new Date(),
        notes: `Paid online via ${providerName}.`,
      },
    });
    await tx.checkoutSession.update({
      where: { id: session.id },
      data: { status: "COMPLETED", completedAt: new Date(), paymentRecordId: payment.id },
    });
    await activatePaidEnrollment(tx, session.enrollmentId);
    await tx.paymentWebhookEvent.update({
      where: { id: recordId },
      data: { status: "PROCESSED", processedAt: new Date(), checkoutSessionId: session.id },
    });
    await audit(tx, {
      actor: null,
      action: "payment.checkout.settled",
      entityType: "PaymentRecord",
      entityId: payment.id,
      subjectUserId: session.studentId,
      after: {
        enrollmentId: session.enrollmentId,
        amount: money(session.amount),
        currency: session.currency,
        provider: providerName,
        providerSessionId: event.providerSessionId,
      },
    });
  });

  const course = enrolledCourse?.course;
  if (student?.email) {
    await sendPaymentReceivedEmail({
      to: student.email,
      firstName: student.firstName || "there",
      courseTitle: course?.title ?? "your course",
      amount: `${session.currency} ${money(session.amount).toLocaleString("en-PK")}`,
    });
  }

  logEvent("info", "payment.checkout.settled", { provider: providerName, sessionId: session.id, enrollmentId: session.enrollmentId });
  return "settled";
}

/** Marks OPEN sessions whose provider window has passed, and reminds students who owe money. Idempotent. */
export async function runPaymentMaintenance(now = new Date()) {
  const expired = await prisma.checkoutSession.updateMany({
    where: { status: "OPEN", expiresAt: { lt: new Date(now.getTime() - SETTLE_GRACE_MINUTES * 60 * 1000) } },
    data: { status: "EXPIRED", failureReason: "The checkout window closed before payment was confirmed." },
  });

  const cutoff = new Date(now.getTime() - REMINDER_AFTER_DAYS * 24 * 60 * 60 * 1000);
  const owing = await prisma.enrollment.findMany({
    where: {
      status: { in: ["PAYMENT_PENDING", "APPROVED", "ACTIVE"] },
      paymentStatus: { in: ["PENDING", "AWAITING_PAYMENT", "RECORDED"] },
      enrolledAt: { lt: cutoff },
      course: { price: { gt: 0 } },
    },
    include: {
      course: { select: { title: true, price: true, currency: true } },
      student: { select: { id: true, email: true, firstName: true } },
    },
    take: 200,
  });

  let reminders = 0;
  for (const enrollment of owing) {
    const balance = await balanceFor(enrollment.id, money(enrollment.course.price));
    if (balance <= 0) continue;
    const recent = await prisma.notification.findFirst({
      where: {
        userId: enrollment.studentId,
        type: NOTIFICATION_TYPES.payment,
        href: "/portal/student/payments",
        createdAt: { gte: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000) },
      },
    });
    if (recent) continue;
    await prisma.notification.create({
      data: {
        userId: enrollment.studentId,
        type: NOTIFICATION_TYPES.payment,
        title: "Payment still pending",
        body: `${enrollment.course.currency} ${balance.toLocaleString("en-PK")} is still due for ${enrollment.course.title}.`,
        href: "/portal/student/payments",
      },
    });
    if (enrollment.student.email) {
      await sendPaymentReminderEmail({
        to: enrollment.student.email,
        firstName: enrollment.student.firstName || "there",
        courseTitle: enrollment.course.title,
        amount: `${enrollment.course.currency} ${balance.toLocaleString("en-PK")}`,
      });
    }
    reminders += 1;
  }

  return { expired: expired.count, reminders };
}
