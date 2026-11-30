import { ButtonLink } from "@/components/ui";
import { getCurrentSession } from "@/lib/auth/session";

/**
 * The enroll action depends on the visitor: students continue in the Student
 * Portal, everyone else is asked to create an account. Render it inside a
 * `<Suspense>` boundary because it reads the session cookie.
 */
export async function EnrollCta({ courseTitle }: { courseTitle: string }) {
  const session = await getCurrentSession();
  const isStudent = session?.user.roleKey === "STUDENT";

  return (
    <div className="flex flex-col gap-2">
      <ButtonLink href={isStudent ? "/portal/student/courses" : "/register"} size="lg" className="w-full sm:w-auto">
        Enroll
      </ButtonLink>
      <p className="text-sm text-muted">
        {isStudent
          ? "Continue in the Student Portal to enroll in this course."
          : session
            ? "Student accounts enroll from the Student Portal. Staff accounts can view the course without enrolling."
            : `Create your account to enroll in ${courseTitle}.`}
      </p>
    </div>
  );
}
