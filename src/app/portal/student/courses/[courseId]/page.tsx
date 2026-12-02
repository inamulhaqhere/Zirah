import type { Metadata } from "next";
import { CoursePlayer } from "@/components/portal/student/course-player";

export const metadata: Metadata = { title: "Course player" };

export default async function CoursePlayerPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <CoursePlayer courseId={courseId} />;
}
