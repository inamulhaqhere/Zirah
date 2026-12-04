// Finance view: money actually collected, money still owed, refunds and the online-checkout
// funnel. Every number is summed from PaymentRecord and Enrollment rows — nothing is estimated.
import { prisma } from "@/lib/db/client";

export type Money = { amount: number; count: number };

export type CourseMoney = {
  courseId: string;
  title: string;
  collected: number;
  pending: number;
  refunded: number;
  students: number;
};

export type MonthMoney = { key: string; label: string; collected: number; count: number };

export type FinanceOverview = {
  days: number;
  currency: string;
  collected: Money;
  refunded: Money;
  failed: Money;
  outstanding: Money;
  byCourse: CourseMoney[];
  months: MonthMoney[];
  online: { created: number; completed: number; expired: number; conversion: number; settled: number };
};

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function financeOverview(days = 90): Promise<FinanceOverview> {
  const now = new Date();
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const [payments, openEnrollments, sessions] = await Promise.all([
    prisma.paymentRecord.findMany({
      where: { createdAt: { gte: since } },
      select: {
        amount: true,
        currency: true,
        status: true,
        createdAt: true,
        enrollment: { select: { courseId: true, course: { select: { title: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    prisma.enrollment.findMany({
      where: {
        status: { in: ["PAYMENT_PENDING", "APPROVED", "ACTIVE"] },
        paymentStatus: { in: ["PENDING", "AWAITING_PAYMENT", "RECORDED", "FAILED"] },
        course: { price: { gt: 0 } },
      },
      select: {
        id: true,
        studentId: true,
        courseId: true,
        course: { select: { title: true, price: true, currency: true } },
        payments: { where: { status: "VERIFIED" }, select: { amount: true } },
      },
      take: 5000,
    }),
    prisma.checkoutSession.findMany({
      where: { createdAt: { gte: since } },
      select: { status: true, amount: true },
      take: 5000,
    }),
  ]);

  const collected = { amount: 0, count: 0 };
  const refunded = { amount: 0, count: 0 };
  const failed = { amount: 0, count: 0 };
  const currency = payments[0]?.currency || process.env.PAYMENT_CURRENCY || "PKR";
  const courses = new Map<string, CourseMoney>();
  const months = new Map<string, MonthMoney>();

  for (let index = 5; index >= 0; index -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1));
    months.set(monthKey(date), {
      key: monthKey(date),
      label: date.toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }),
      collected: 0,
      count: 0,
    });
  }

  for (const payment of payments) {
    const amount = Number(payment.amount);
    if (payment.status === "VERIFIED") {
      collected.amount += amount;
      collected.count += 1;
      const bucket = months.get(monthKey(payment.createdAt));
      if (bucket) {
        bucket.collected += amount;
        bucket.count += 1;
      }
    } else if (payment.status === "REFUNDED") {
      refunded.amount += amount;
      refunded.count += 1;
    } else if (payment.status === "FAILED") {
      failed.amount += amount;
      failed.count += 1;
    }

    const courseId = payment.enrollment.courseId;
    const row = courses.get(courseId) ?? {
      courseId,
      title: payment.enrollment.course.title,
      collected: 0,
      pending: 0,
      refunded: 0,
      students: 0,
    };
    if (payment.status === "VERIFIED") row.collected += amount;
    if (payment.status === "REFUNDED") row.refunded += amount;
    // Pending claims are counted below from open enrollments, which carry the real balance.
    courses.set(courseId, row);
  }

  const outstanding = { amount: 0, count: 0 };
  const owingStudents = new Map<string, Set<string>>();
  for (const enrollment of openEnrollments) {
    const paid = enrollment.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const balance = money(Number(enrollment.course.price) - paid);
    if (balance <= 0) continue;
    outstanding.amount += balance;
    outstanding.count += 1;
    const row = courses.get(enrollment.courseId) ?? {
      courseId: enrollment.courseId,
      title: enrollment.course.title,
      collected: 0,
      pending: 0,
      refunded: 0,
      students: 0,
    };
    row.pending += balance;
    const set = owingStudents.get(enrollment.courseId) ?? new Set<string>();
    set.add(enrollment.studentId);
    owingStudents.set(enrollment.courseId, set);
    courses.set(enrollment.courseId, row);
  }
  for (const [courseId, row] of courses) {
    row.students = owingStudents.get(courseId)?.size ?? 0;
  }

  const created = sessions.length;
  const completed = sessions.filter((s) => s.status === "COMPLETED").length;
  const expired = sessions.filter((s) => s.status === "EXPIRED").length;

  return {
    days,
    currency,
    collected: { amount: money(collected.amount), count: collected.count },
    refunded: { amount: money(refunded.amount), count: refunded.count },
    failed: { amount: money(failed.amount), count: failed.count },
    outstanding: { amount: money(outstanding.amount), count: outstanding.count },
    byCourse: [...courses.values()]
      .map((row) => ({
        ...row,
        collected: money(row.collected),
        pending: money(row.pending),
        refunded: money(row.refunded),
      }))
      .sort((a, b) => b.collected - a.collected),
    months: [...months.values()].map((month) => ({ ...month, collected: money(month.collected) })),
    online: {
      created,
      completed,
      expired,
      conversion: created === 0 ? 0 : Math.round((completed / created) * 100),
      settled: money(sessions.filter((s) => s.status === "COMPLETED").reduce((sum, s) => sum + Number(s.amount), 0)),
    },
  };
}
