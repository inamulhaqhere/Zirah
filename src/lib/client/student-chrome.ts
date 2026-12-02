import { dayKey } from "./format";
import { isLiveEnrollment, list, num, type AlertItem, type EnrollmentLike, type SessionItem, type StudentOverview } from "./student";

/**
 * Header and rail context for the student portal, derived from the same overview
 * payload the dashboard renders so the rail counts never disagree with the page.
 */
export interface StudentChrome {
  /** "Autumn term · DEMO-NAT-2027-A", or null when the student has no batch yet. */
  context: string | null;
  /** Nav href → count. Only destinations where a number means something. */
  badges: Record<string, number>;
  /** The single next session, used for the hero band. */
  nextSession: SessionItem | null;
}

const TERM_SEASONS: Array<[number, string]> = [
  [0, "Winter"],
  [2, "Spring"],
  [5, "Summer"],
  [8, "Autumn"],
];

/** Season of the academic year plus calendar year, e.g. "Autumn term 2026". */
export function termLabel(date: Date): string {
  const month = date.getMonth();
  let season = "Winter";
  for (let i = TERM_SEASONS.length - 1; i >= 0; i -= 1) {
    const entry = TERM_SEASONS[i];
    if (entry && month >= entry[0]) {
      season = entry[1];
      break;
    }
  }
  const academicYear = month >= 8 ? date.getFullYear() + 1 : date.getFullYear();
  return `${season} term ${academicYear}`;
}

function pendingPayment(enrollment: EnrollmentLike): boolean {
  const status = (enrollment.paymentStatus ?? "").toUpperCase();
  const enrollmentStatus = (enrollment.status ?? "").toUpperCase();
  if (enrollmentStatus === "COMPLETED") return false;
  return status !== "" && status !== "PAID" && status !== "WAIVED";
}

export function buildStudentChrome(data: StudentOverview | null | undefined, now: Date = new Date()): StudentChrome {
  if (!data) return { context: null, badges: {}, nextSession: null };

  const enrollments = list<EnrollmentLike>(data.enrollments);
  const live = enrollments.filter(isLiveEnrollment);
  const sessions = list<SessionItem>(data.upcomingSessions);
  const alerts = list<AlertItem>(data.alerts);

  const batch = live.find((enrollment) => enrollment.batch?.code)?.batch;
  const context = [termLabel(now), batch?.code ?? null].filter(Boolean).join(" · ") || null;

  const badges: Record<string, number> = {};
  const assignments = num(data.pendingAssignments);
  if (assignments > 0) badges["/portal/student/assignments"] = assignments;
  if (alerts.length > 0) badges["/portal/student/feedback"] = alerts.length;
  const unpaid = live.filter(pendingPayment).length;
  if (unpaid > 0) badges["/portal/student/payments"] = unpaid;

  return { context, badges, nextSession: sessions[0] ?? null };
}

/** Monday-first keys for the week containing `now`, in the student's own zone. */
export function weekKeys(now: Date, timeZone?: string | null): string[] {
  const todayKey = dayKey(now, timeZone);
  const [year, month, day] = todayKey.split("-").map(Number);
  if (!year || !month || !day) return [];
  const utc = Date.UTC(year, month - 1, day);
  const weekday = new Date(utc).getUTCDay(); // 0 = Sunday
  const toMonday = (weekday + 6) % 7;
  const monday = utc - toMonday * 86_400_000;
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday + index * 86_400_000);
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  });
}
