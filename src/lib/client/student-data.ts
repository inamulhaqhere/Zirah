// Server-side loaders for the student portal pages.
import { rowsOf, type ApiFetchError } from "./api";
import { load } from "./server";
import { detailPart, isLiveEnrollment, type EnrollmentLike, type StudentCourseDetail } from "./student";

export interface CourseContent {
  enrollment: EnrollmentLike;
  courseId: string;
  /** Null when the course detail request failed (the enrollment is still listed). */
  detail: StudentCourseDetail | null;
}

export type CourseContentResult = { ok: true; items: CourseContent[]; failed: number } | { ok: false; error: ApiFetchError };

/**
 * The student's enrollments, each with its course content (modules, assignments,
 * quizzes, labs, milestones). The API exposes that content only per course, so
 * every enrolled course is loaded; failures are counted, not hidden.
 */
export async function loadCourseContent(): Promise<CourseContentResult> {
  const enrolled = await load<unknown[]>("/api/student/courses");
  if (!enrolled.ok) return { ok: false, error: enrolled.error };

  const enrollments = rowsOf<EnrollmentLike>(enrolled.data).filter((row) => row?.courseId && isLiveEnrollment(row));
  const items = await Promise.all(
    enrollments.map(async (enrollment) => {
      const detail = await load<StudentCourseDetail>(`/api/student/courses/${encodeURIComponent(enrollment.courseId)}`);
      return { enrollment, courseId: enrollment.courseId, detail: detail.ok ? detail.data : null };
    })
  );
  return { ok: true, items, failed: items.filter((item) => !item.detail).length };
}

/** One record of a course detail list (assignment, quiz, lab), found by id across all courses. */
export function findContentPart<T extends { id: string }>(result: CourseContentResult, key: "assignments" | "quizzes" | "labs" | "milestones", id: string): { item: T; content: CourseContent } | null {
  if (!result.ok) return null;
  for (const content of result.items) {
    const item = detailPart<T>(content.detail, key).find((part) => part?.id === id);
    if (item) return { item, content };
  }
  return null;
}
