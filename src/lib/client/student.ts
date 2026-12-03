// Response shapes of the student API. Field names follow docs/API_CONTRACT.md
// and the Prisma models; dates may arrive as ISO strings and decimals as strings,
// so every number goes through `num()` and every list through `list()`.
import { num, personName, toDate } from "@/lib/client/format";

export type MaybeNumber = number | string | null | undefined;
export type MaybeDate = string | Date | null | undefined;
export type MaybeString = string | null | undefined;

/** `Decimal` → number, anything else → `fallback` (from `format.ts`). */
export { num };

/** Missing or malformed lists render as empty. */
export function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function text(value: unknown): string {
  return typeof value === "string" ? value : typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

/** Reads a string array from a JSON column (`[]`, `["a","b"]` or `[{label}]`). */
export function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item : item && typeof item === "object" && "label" in item ? text(item.label) : item && typeof item === "object" && "title" in item ? text(item.title) : ""))
    .filter(Boolean);
}

export interface ChecklistItem {
  label: string;
  url?: string;
}

/** `readinessChecklist` items: plain strings or `{ label, url }` objects. */
export function checklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string") return item.trim() ? [{ label: item }] : [];
    if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      const label = text(record.label) || text(record.title) || text(record.text);
      if (!label) return [];
      const url = typeof record.url === "string" && /^https?:\/\//i.test(record.url) ? record.url : undefined;
      return [{ label, url }];
    }
    return [];
  });
}

export const person = personName;

// ---------- Shared references ----------

export interface UserRef {
  id?: string;
  firstName?: MaybeString;
  lastName?: MaybeString;
}

export interface CourseRef {
  id?: string;
  title?: string;
  code?: MaybeString;
  slug?: MaybeString;
  level?: MaybeString;
  language?: MaybeString;
  divisionCode?: MaybeString;
  durationWeeks?: MaybeNumber;
  thumbnailUrl?: MaybeString;
}

export interface BatchRef {
  id?: string;
  name?: string;
  code?: MaybeString;
}

// ---------- Enrollment ----------

export interface EnrollmentLike {
  id?: string;
  studentId?: MaybeString;
  courseId: string;
  batchId?: MaybeString;
  status: string;
  paymentStatus?: MaybeString;
  progressPct?: MaybeNumber;
  finalGrade?: MaybeNumber;
  enrolledAt?: MaybeDate;
  completedAt?: MaybeDate;
  type?: MaybeString;
  course?: CourseRef | null;
  batch?: BatchRef | null;
  // Tolerated when the API spreads course fields onto the enrollment row.
  title?: string;
  code?: MaybeString;
  level?: MaybeString;
}

/** Course of an enrollment-like row: nested `course` or the row itself. */
export function courseOf(item: { course?: CourseRef | null; title?: string; id?: string; code?: MaybeString; level?: MaybeString; thumbnailUrl?: MaybeString } | null | undefined): CourseRef | null {
  if (!item) return null;
  if (item.course && typeof item.course === "object") return item.course;
  return typeof item.title === "string" ? { id: item.id, title: item.title, code: item.code, level: item.level, thumbnailUrl: item.thumbnailUrl } : null;
}

/** Enrollment fields of a list row: nested `enrollment` or the row itself. */
export function enrollmentOf(item: { enrollment?: EnrollmentLike | null; courseId?: string; status?: string; progressPct?: MaybeNumber } | null | undefined): EnrollmentLike | null {
  if (!item) return null;
  if (item.enrollment && typeof item.enrollment === "object") return item.enrollment;
  return item.courseId && item.status && item.progressPct !== undefined ? (item as unknown as EnrollmentLike) : null;
}

export const courseTitle = (item: Parameters<typeof courseOf>[0]) => courseOf(item)?.title || "Untitled course";

// ---------- Sessions, attendance ----------

export interface SessionItem {
  id: string;
  batchId?: MaybeString;
  courseId?: MaybeString;
  mentorId?: MaybeString;
  title?: MaybeString;
  type?: MaybeString;
  startsAt: MaybeDate;
  endsAt?: MaybeDate;
  status?: MaybeString;
  provider?: MaybeString;
  meetingUrl?: MaybeString;
  course?: CourseRef | null;
  batch?: BatchRef | null;
  mentor?: UserRef | null;
}

export interface AttendanceRow {
  id?: string;
  sessionId?: MaybeString;
  studentId?: MaybeString;
  status: string;
  presentSeconds?: MaybeNumber;
  sessionSeconds?: MaybeNumber;
  attendanceRatio?: MaybeNumber;
  method?: MaybeString;
  corrected?: boolean;
  session?: SessionItem | null;
  course?: CourseRef | null;
  title?: MaybeString;
  startsAt?: MaybeDate;
}

// ---------- Assignments ----------

export interface SubmissionItem {
  id?: string;
  assignmentId?: MaybeString;
  version?: MaybeNumber;
  text?: MaybeString;
  fileAssetId?: MaybeString;
  fileName?: MaybeString;
  file?: { id?: string; fileName?: string; sizeBytes?: number } | null;
  url?: MaybeString;
  submittedAt?: MaybeDate;
  status: string;
  score?: MaybeNumber;
  feedback?: MaybeString;
  gradedAt?: MaybeDate;
  gradedBy?: UserRef | null;
}

export interface AssignmentItem {
  id: string;
  courseId: string;
  moduleId?: MaybeString;
  title: string;
  description?: MaybeString;
  type?: string;
  maxScore?: MaybeNumber;
  availableFrom?: MaybeDate;
  dueAt: MaybeDate;
  allowLate?: boolean;
  latePenaltyPct?: MaybeNumber;
  course?: CourseRef | null;
  courseTitle?: MaybeString;
  submission?: SubmissionItem | null;
  latestSubmission?: SubmissionItem | null;
}

export const submissionOf = (item: AssignmentItem) => item.submission ?? item.latestSubmission ?? null;

// ---------- Quizzes ----------

export interface QuizQuestion {
  id: string;
  type: "MCQ" | "TRUE_FALSE" | "SHORT" | string;
  prompt: string;
  options?: string[];
  points?: MaybeNumber;
}

export interface QuizAttempt {
  id: string;
  quizId?: MaybeString;
  attemptNo?: MaybeNumber;
  answers?: unknown;
  score?: MaybeNumber;
  maxScore?: MaybeNumber;
  passed?: boolean | null;
  status: string;
  startedAt?: MaybeDate;
  submittedAt?: MaybeDate;
}

export interface QuizItem {
  id: string;
  courseId: string;
  moduleId?: MaybeString;
  title: string;
  description?: MaybeString;
  passingScore?: MaybeNumber;
  timeLimitMinutes?: MaybeNumber;
  maxAttempts?: MaybeNumber;
  /** Questions without answers (the student must never receive `correctAnswer` here). */
  questions?: unknown;
  attempts?: QuizAttempt[] | null;
  course?: CourseRef | null;
  courseTitle?: MaybeString;
}

/** Questions of a quiz, with any leaked answer keys removed before rendering. */
export function quizQuestions(value: unknown): QuizQuestion[] {
  const items: unknown = typeof value === "string" ? safeParse(value) : value;
  if (!Array.isArray(items)) return [];
  return items.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const q = raw as Record<string, unknown>;
    const id = text(q.id);
    const prompt = text(q.prompt);
    if (!id || !prompt) return [];
    const options = Array.isArray(q.options) ? q.options.map(text).filter(Boolean) : [];
    return [{ id, type: text(q.type) || "MCQ", prompt, options, points: q.points as MaybeNumber }];
  });
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

export const inProgressAttempt = (quiz: QuizItem): QuizAttempt | null => list<QuizAttempt>(quiz.attempts).find((a) => a?.status === "IN_PROGRESS") ?? null;
export const attemptsUsed = (quiz: QuizItem): number => list<QuizAttempt>(quiz.attempts).length;

/** An attempt as the browser may see it (no answers, no grading keys). */
export interface AttemptView {
  id: string;
  status: string;
  attemptNo: number;
  score: number | null;
  maxScore: number | null;
  passed: boolean | null;
  startedAt: string | null;
  submittedAt: string | null;
}

export function attemptView(attempt: Partial<QuizAttempt> | null | undefined): AttemptView | null {
  if (!attempt?.id) return null;
  return {
    id: attempt.id,
    status: attempt.status ?? "IN_PROGRESS",
    attemptNo: num(attempt.attemptNo),
    score: attempt.score == null ? null : num(attempt.score),
    maxScore: attempt.maxScore == null ? null : num(attempt.maxScore),
    passed: attempt.passed ?? null,
    startedAt: toDate(attempt.startedAt)?.toISOString() ?? null,
    submittedAt: toDate(attempt.submittedAt)?.toISOString() ?? null,
  };
}

// ---------- Labs ----------

export interface LabCompletion {
  id?: string;
  labId?: MaybeString;
  status: string;
  startedAt?: MaybeDate;
  completedAt?: MaybeDate;
  notes?: MaybeString;
  fileAssetId?: MaybeString;
  evaluationNotes?: MaybeString;
  aiFlags?: unknown;
  reviewedAt?: MaybeDate;
}

export interface LabItem {
  id: string;
  courseId: string;
  moduleId?: MaybeString;
  title: string;
  description?: MaybeString;
  deliveryType?: string;
  objectives?: unknown;
  readinessChecklist?: unknown;
  estimatedMinutes?: MaybeNumber;
  fileAssetId?: MaybeString;
  externalUrl?: MaybeString;
  order?: MaybeNumber;
  completion?: LabCompletion | null;
  completions?: LabCompletion[] | null;
  course?: CourseRef | null;
  courseTitle?: MaybeString;
}

export const completionOf = (lab: LabItem): LabCompletion | null => lab.completion ?? list<LabCompletion>(lab.completions)[0] ?? null;

/** AI flags are suggestions only; they are shown as pending mentor review, never as results. */
export function aiFlagLabels(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) {
    return value.map((v) => (v && typeof v === "object" ? text((v as Record<string, unknown>).label) || text((v as Record<string, unknown>).message) : text(v))).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) return [value];
  if (typeof value === "object") return stringList(Object.keys(value));
  return [];
}

// ---------- Milestones, timeline, alerts, feedback ----------

export interface MilestoneProgress {
  id?: string;
  milestoneId?: MaybeString;
  title: string;
  description?: MaybeString;
  order?: MaybeNumber;
  achieved?: boolean;
  achievedAt?: MaybeDate;
  course?: CourseRef | null;
  courseId?: MaybeString;
}

export interface TimelineItem {
  id?: string;
  type?: MaybeString;
  title?: MaybeString;
  description?: MaybeString;
  metadata?: unknown;
  occurredAt: MaybeDate;
  enrollmentId?: MaybeString;
}

export interface AlertItem {
  id: string;
  type?: MaybeString;
  severity?: MaybeString;
  status?: string;
  details?: unknown;
  message?: MaybeString;
  courseId?: MaybeString;
  course?: CourseRef | null;
  courseTitle?: MaybeString;
  batchId?: MaybeString;
  createdAt: MaybeDate;
  resolvedAt?: MaybeDate;
}

export interface FeedbackItem {
  id?: string;
  authorId?: MaybeString;
  courseId?: MaybeString;
  category?: MaybeString;
  message: string;
  createdAt?: MaybeDate;
  author?: UserRef | null;
  course?: CourseRef | null;
  courseTitle?: MaybeString;
}

// ---------- Discover, certificates, overview ----------

export interface CrossDivisionRequest {
  id?: string;
  status: string;
  languageEvidence?: MaybeString;
  reviewNote?: MaybeString;
  createdAt?: MaybeDate;
}

export interface DiscoverCourse extends CourseRef {
  id: string;
  title: string;
  shortDescription?: MaybeString;
  price?: MaybeNumber;
  currency?: MaybeString;
  languageRequirement?: MaybeString;
  eligible?: boolean;
  reason?: MaybeString;
  existingRequest?: CrossDivisionRequest | null;
}

export interface CertificateItem {
  id?: string;
  certificateId: string;
  courseId?: MaybeString;
  courseTitle?: MaybeString;
  studentName?: MaybeString;
  finalGrade?: MaybeNumber;
  issueDate: MaybeDate;
  status?: string;
  revokedAt?: MaybeDate;
  revocationReason?: MaybeString;
  course?: CourseRef | null;
}

export interface StudentOverview {
  enrollments?: EnrollmentLike[] | null;
  attendanceRate?: MaybeNumber;
  pendingAssignments?: MaybeNumber;
  nextAssignment?: {
    id?: string;
    title?: MaybeString;
    dueAt?: MaybeString;
    courseId?: MaybeString;
    course?: CourseRef | null;
  } | null;
  upcomingSessions?: SessionItem[] | null;
  alerts?: AlertItem[] | null;
  milestones?: MilestoneProgress[] | null;
}

export interface ModuleLesson {
  id?: string;
  title?: string;
  type?: MaybeString;
  contentUrl?: MaybeString;
  durationMinutes?: MaybeNumber;
  order?: MaybeNumber;
  isPublished?: boolean;
  completed?: boolean;
}

export interface CourseModuleItem {
  id?: string;
  title?: string;
  description?: MaybeString;
  order?: MaybeNumber;
  lessons?: ModuleLesson[] | null;
}

/** `GET /api/student/courses/[courseId]`: the course, its content and the student's enrollment. */
export interface StudentCourseDetail {
  id?: string;
  title?: string;
  code?: MaybeString;
  level?: MaybeString;
  description?: MaybeString;
  thumbnailUrl?: MaybeString;
  durationWeeks?: MaybeNumber;
  course?: CourseRef & { description?: MaybeString } | null;
  enrollment?: EnrollmentLike | null;
  modules?: CourseModuleItem[] | null;
  assignments?: AssignmentItem[] | null;
  quizzes?: QuizItem[] | null;
  labs?: LabItem[] | null;
  milestones?: MilestoneProgress[] | null;
  feedback?: FeedbackItem[] | null;
}

// ---------- Derived display values ----------

export interface MentorOption {
  id: string;
  name: string;
}

/** Distinct mentors of a list of sessions, for the mentor picker of teaching feedback. */
export function mentorsFromSessions(sessions: { mentor?: UserRef | null }[]): MentorOption[] {
  const seen = new Map<string, string>();
  for (const session of sessions) {
    if (session.mentor?.id && !seen.has(session.mentor.id)) seen.set(session.mentor.id, personName(session.mentor));
  }
  return Array.from(seen, ([id, name]) => ({ id, name }));
}

/** Course name of a row: nested `course`, `courseTitle`, or a placeholder. */
export function courseLabel(item: { course?: CourseRef | null; courseTitle?: MaybeString } | null | undefined): string {
  return item?.course?.title || item?.courseTitle || "Untitled course";
}

/** Only `http(s)` URLs are linked (never `javascript:` or relative junk). */
export function safeUrl(value: unknown): string | undefined {
  return typeof value === "string" && /^https?:\/\//i.test(value) ? value : undefined;
}

/** A class can be joined only while it is live or scheduled and has a meeting link. */
export function joinableSession(session: Pick<SessionItem, "status" | "meetingUrl">): { open: boolean; url?: string } {
  const url = safeUrl(session.meetingUrl);
  const open = !!url && (session.status === "LIVE" || session.status === "SCHEDULED");
  return open ? { open: true, url } : { open: false };
}

const LIVE_ENROLLMENTS = new Set(["APPROVED", "ACTIVE", "COMPLETED"]);
export const isLiveEnrollment = (item: { status?: string } | null | undefined): boolean => !!item?.status && LIVE_ENROLLMENTS.has(item.status);

const DUE_SOON_MS = 48 * 60 * 60 * 1000;

export type AssignmentState = "SCHEDULED" | "OPEN" | "DUE_SOON" | "OVERDUE" | "SUBMITTED" | "GRADED";

/** Where an assignment stands for the student, from its due date and latest submission. */
export function assignmentState(item: Pick<AssignmentItem, "dueAt" | "availableFrom" | "allowLate" | "submission" | "latestSubmission">, now = Date.now()): AssignmentState {
  const submission = item.submission ?? item.latestSubmission;
  if (submission?.status === "GRADED" || submission?.gradedAt) return "GRADED";
  if (submission) return "SUBMITTED";
  const due = toDate(item.dueAt)?.getTime();
  if (due && due < now) return "OVERDUE";
  const from = toDate(item.availableFrom)?.getTime();
  if (from && from > now) return "SCHEDULED";
  if (due && due - now <= DUE_SOON_MS) return "DUE_SOON";
  return "OPEN";
}

const STATE_LABELS: Record<AssignmentState, string> = {
  SCHEDULED: "Not open yet",
  OPEN: "Not submitted",
  DUE_SOON: "Due soon",
  OVERDUE: "Overdue",
  SUBMITTED: "Submitted",
  GRADED: "Graded",
};
export const assignmentStateLabel = (state: AssignmentState) => STATE_LABELS[state];

const attemptTime = (attempt: QuizAttempt): number => toDate(attempt.submittedAt ?? attempt.startedAt)?.getTime() ?? 0;

/** Finished attempts of a quiz, best score first. */
export function finishedAttempts(quiz: Pick<QuizItem, "attempts">): QuizAttempt[] {
  return list<QuizAttempt>(quiz.attempts)
    .filter((attempt) => attempt?.status && attempt.status !== "IN_PROGRESS")
    .sort((a, b) => num(b.score) - num(a.score));
}

export function latestAttempt(quiz: Pick<QuizItem, "attempts">): QuizAttempt | null {
  return finishedAttempts(quiz).sort((a, b) => attemptTime(b) - attemptTime(a))[0] ?? null;
}

/** A list of the course detail, wherever the API put it (top level or under `course`). */
export function detailPart<T>(detail: StudentCourseDetail | null | undefined, key: "modules" | "assignments" | "quizzes" | "labs" | "milestones" | "feedback"): T[] {
  if (!detail) return [];
  const own = (detail as unknown as Record<string, unknown>)[key];
  if (Array.isArray(own)) return own as T[];
  const nested = detail.course ? (detail.course as unknown as Record<string, unknown>)[key] : undefined;
  return Array.isArray(nested) ? (nested as T[]) : [];
}

/** Heading course of a course detail: the nested `course`, else the response itself. */
export function detailCourse(detail: StudentCourseDetail): CourseRef & { description?: MaybeString } {
  return detail.course?.title ? detail.course : { id: detail.id, title: detail.title, code: detail.code, level: detail.level, thumbnailUrl: detail.thumbnailUrl, durationWeeks: detail.durationWeeks, description: detail.description };
}

/** Free text of a JSON `details` column when it carries a note (never invented otherwise). */
export function detailText(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const record = value as Record<string, unknown>;
  return text(record.message) || text(record.note) || text(record.summary) || text(record.reason);
}
