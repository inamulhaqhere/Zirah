import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { PortalPage, Progress } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { apiGet } from "@/lib/client/server";

export const metadata: Metadata = { title: "Students" };

type Enrollment = {
  id: string; status: string; progressPct: string | number;
  student: { id: string; firstName: string; lastName: string; email: string; status: string };
  course: { id: string; title: string; code: string };
  batch: { id: string; name: string; code: string } | null;
};

export default async function MentorStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const batchParam = params.batch;
  const batchId = Array.isArray(batchParam) ? batchParam[0] : batchParam;
  const all = await apiGet<Enrollment[]>("/api/mentor/students");
  const enrollments = batchId ? all.filter((row) => row.batch?.id === batchId) : all;
  const rosterOf = batchId ? all.find((row) => row.batch?.id === batchId)?.batch?.name : null;
  return (
    <PortalPage
      title="Students"
      description={rosterOf ? `Roster for ${rosterOf}.` : "Everyone enrolled in your batches, newest first."}
      actions={
        batchId ? (
          <Link href="/portal/mentor/students" className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-accent hover:bg-accent-soft">
            Show all students
          </Link>
        ) : null
      }
    >
      <DataTable<Enrollment>
        caption="Students in my batches"
        rows={enrollments}
        rowKey={(e) => e.id}
        empty={{ icon: Users, title: batchId ? "Nobody enrolled in this batch yet" : "No students yet", description: batchId ? "Enrollments appear here once students join this batch." : "Students appear here when they enroll in your batches." }}
        columns={[
          {
            key: "student", header: "Student",
            cell: (e) => (
              <Link href={`/portal/mentor/students/${e.student.id}`} className="font-medium text-ink underline-offset-4 hover:underline">
                {e.student.firstName} {e.student.lastName}
                <span className="block text-xs font-normal text-muted">{e.student.email}</span>
              </Link>
            ),
          },
          { key: "course", header: "Course", cell: (e) => e.course.code },
          { key: "batch", header: "Batch", hideOnMobile: true, cell: (e) => e.batch?.name ?? "—" },
          {
            key: "progress", header: "Progress",
            cell: (e) => (
              <span className="flex items-center gap-2">
                <Progress value={Number(e.progressPct)} className="w-24" />
                <span className="text-xs text-muted">{Math.round(Number(e.progressPct))}%</span>
              </span>
            ),
          },
          { key: "status", header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
        ]}
      />
    </PortalPage>
  );
}
