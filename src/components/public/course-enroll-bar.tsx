import { ButtonLink } from "@/components/ui";
import { getCurrentSession } from "@/lib/auth/session";
import type { PublicCourseCard } from "./data";
import { formatPrice } from "./format";

/**
 * Phone-only enroll bar pinned to the bottom of the course page, so the price
 * and the action stay reachable while reading the outline. Reads the session
 * cookie, so render it inside a `<Suspense>` boundary.
 */
export async function CourseEnrollBar({ course }: { course: PublicCourseCard }) {
  const session = await getCurrentSession();
  const isStudent = session?.user.roleKey === "STUDENT";

  return (
    <div
      data-course-enroll-bar
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="text-xs text-muted">{course.price === 0 ? "Free course" : "Course fee"}</p>
          <p className="truncate text-base font-semibold tabular-nums text-ink">{formatPrice(course)}</p>
        </div>
        <ButtonLink
          href={isStudent ? "#enroll" : `/register?next=${encodeURIComponent(`/courses/${course.slug}`)}`}
          aria-label={`Enroll in ${course.title}`}
          className="shrink-0"
        >
          Enroll
        </ButtonLink>
      </div>
    </div>
  );
}
