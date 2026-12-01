import { ButtonLink } from "@/components/ui";
import { getCurrentSession } from "@/lib/auth/session";
import { homeFor } from "@/lib/client/types";
import type { PublicCourseCard } from "./data";
import { formatPrice } from "./format";
import { EnrollCourseButton } from "./enroll-course-button";

/**
 * The enroll action depends on the visitor: a signed-in student enrolls right
 * here, a visitor signs up and comes back to this page, staff go to their own
 * dashboard. Render it inside a `<Suspense>` boundary (it reads the session).
 */
export async function EnrollCta({ course }: { course: PublicCourseCard }) {
  const session = await getCurrentSession();
  const isStudent = session?.user.roleKey === "STUDENT";
  const next = encodeURIComponent(`/courses/${course.slug}`);

  if (isStudent) {
    return (
      <div className="flex flex-col gap-2">
        <EnrollCourseButton
          courseId={course.id}
          paid={course.price > 0}
          crossDivision={!!session.user.divisionCode && session.user.divisionCode !== course.divisionCode}
          label={course.price > 0 ? `Enroll and pay ${formatPrice(course)}` : "Enroll for free"}
        />
        <p className="text-sm text-muted">
          {course.price > 0
            ? "Enroll now, then upload your bank-transfer receipt on the payment page."
            : "Free course: your enrollment opens immediately."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {session ? (
        <ButtonLink href={homeFor(session.user.roleKey)} size="lg" className="w-full sm:w-auto">
          Go to your dashboard
        </ButtonLink>
      ) : (
        <ButtonLink href={`/register?next=${next}`} size="lg" className="w-full sm:w-auto">
          Enroll
        </ButtonLink>
      )}
      <p className="text-sm text-muted">
        {session
          ? "Student accounts enroll from this page. Staff accounts can view the course without enrolling."
          : `Create your account to enroll in ${course.title}. You will come straight back to this course.`}
      </p>
    </div>
  );
}
