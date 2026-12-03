import type { Metadata } from "next";
import { PortalPage, FigureStrip } from "@/components/ui";
import { AssignmentComposer, type MentorAssignment, type MentorCourse } from "@/components/portal/mentor/assignment-composer";
import { apiGet } from "@/lib/client/server";

export const metadata: Metadata = { title: "Assignments · Mentor" };

export default async function MentorAssignmentsPage() {
  const [assignments, courses] = await Promise.all([
    apiGet<MentorAssignment[]>("/api/mentor/assignments"),
    apiGet<MentorCourse[]>("/api/mentor/courses"),
  ]);

  const open = assignments.filter((a) => new Date(a.dueAt).getTime() >= Date.now()).length;
  const submissions = assignments.reduce((sum, a) => sum + (a._count?.submissions ?? 0), 0);

  return (
    <PortalPage
      title="Assignments"
      description="Set your own graded work. Students see it in their portal and get a notification the moment you publish."
      breadcrumbs={[{ label: "Mentor", href: "/portal/mentor" }, { label: "Assignments" }]}
    >
      <FigureStrip
        className="mb-7"
        items={[
          { label: "Assignments", value: String(assignments.length), note: "across your courses" },
          { label: "Open", value: String(open), note: "still accepting work" },
          { label: "Submissions", value: String(submissions), note: "received so far" },
          { label: "Courses", value: String(courses.length), note: "assigned to you" },
        ]}
      />
      <AssignmentComposer courses={courses} initial={assignments} />
    </PortalPage>
  );
}
