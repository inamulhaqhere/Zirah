// Daily maintenance, called once a day by the Vercel cron. Each step is idempotent, so a
// retried or overlapping run changes nothing twice.
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/db/client";
import { purgeRateLimitBuckets } from "@/lib/security/rate-limit";
import { NOTIFICATION_TYPES, notifyMany } from "@/lib/services/notifications";
import { runPaymentMaintenance } from "@/lib/services/checkout";
import { logEvent } from "@/lib/observability/logger";

/** A payment claim older than this still waiting for staff gets a reminder. */
const CLAIM_REMINDER_DAYS = 3;
/** Session rows past their expiry are dead weight; keep a week of history for audits. */
const SESSION_RETENTION_DAYS = 7;

function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  // A deployment without CRON_SECRET refuses the endpoint rather than leaving it open.
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  return bearer === secret;
}

export async function GET(req: Request) {
  await connection();
  if (!authorised(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const now = new Date();
  const sessionCutoff = new Date(now.getTime() - SESSION_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const claimCutoff = new Date(now.getTime() - CLAIM_REMINDER_DAYS * 24 * 60 * 60 * 1000);

  const [buckets, sessions] = await Promise.all([
    purgeRateLimitBuckets(now),
    prisma.session.deleteMany({ where: { expiresAt: { lte: sessionCutoff } } }),
  ]);

  // Students whose bank-transfer receipt has been waiting on staff for days. The reminder is
  // skipped when an identical one was already sent in the last day, so reruns stay quiet.
  const staleClaims = await prisma.paymentRecord.findMany({
    where: { status: "PENDING", receiptAssetId: { not: null }, createdAt: { lte: claimCutoff } },
    select: { studentId: true, enrollment: { select: { courseId: true } } },
    take: 500,
  });
  const recent = await prisma.notification.findMany({
    where: {
      type: NOTIFICATION_TYPES.payment,
      href: "/portal/student/payments",
      createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
    },
    select: { userId: true },
  });
  const recentlyReminded = new Set(recent.map((n) => n.userId));
  const remind = [...new Set(staleClaims.map((c) => c.studentId))].filter((id) => !recentlyReminded.has(id));
  if (remind.length > 0) {
    await notifyMany(remind, {
      type: NOTIFICATION_TYPES.payment,
      title: "Your payment is still being reviewed",
      body: "Your receipt has been with the academic team for more than three days. We will activate your course as soon as it is verified.",
      href: "/portal/student/payments",
    });
  }

  // Payments maintenance is best-effort: a database that has not seen the payment-gateway
  // migration yet must not stop the other steps from running.
  let payments = { expired: 0, reminders: 0 };
  try {
    payments = await runPaymentMaintenance(now);
  } catch (error) {
    logEvent("error", "cron.daily.payments_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const summary = {
    bucketsPurged: buckets,
    sessionsPurged: sessions.count,
    remindersSent: remind.length,
    checkoutsExpired: payments.expired,
    tuitionRemindersSent: payments.reminders,
  };
  logEvent("info", "cron.daily", summary);
  return NextResponse.json({ ok: true, ...summary });
}
