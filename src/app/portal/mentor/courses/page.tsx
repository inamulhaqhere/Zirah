import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { PortalPage } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { apiGet } from "@/lib/client/server";

export const metadata: Metadata = { title: "Courses" };

type Course = {
  id: string; code: string; title: string; status: string; level: string;
  division: { code: string; name: string };
  _count: { modules: number; enrollments: number; batches: number };
};

export default async function MentorCoursesPage() {
  const courses = await apiGet<Course[]>("/api/mentor/courses");
  return (
    <PortalPage title="Courses" description="Programs you teach, with their modules, students and batches.">
      <DataTable<Course>
        caption="My courses"
        rows={courses}
        rowKey={(c) => c.id}
        empty={{ icon: BookOpen, title: "No courses assigned", description: "Courses appear here once you are assigned to a batch." }}
        columns={[
          {
            key: "course", header: "Course",
            cell: (c) => (
              <span className="font-medium text-ink">
                {c.title}
                <span className="block text-xs font-normal text-muted">{c.code} · {c.division.code}</span>
              </span>
            ),
          },
          { key: "level", header: "Level", cell: (c) => c.level },
          { key: "modules", header: "Modules", cell: (c) => c._count.modules },
          { key: "students", header: "Students", cell: (c) => c._count.enrollments },
          { key: "batches", header: "Batches", cell: (c) => c._count.batches },
          { key: "status", header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
        ]}
      />
    </PortalPage>
  );
}
