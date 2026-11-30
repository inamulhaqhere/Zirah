import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { PortalPage } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { ButtonLink } from "@/components/ui";
import { dateAttributes, formatDate, formatNumber, num } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { courseLabel, type EnrollmentLike } from "@/lib/client/student";

export const metadata: Metadata = { title: "My Courses" };

export default function MyCoursesPage() {
  return (
    <Deferred>
      <MyCourses />
    </Deferred>
  );
}

async function MyCourses() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown[]>("/api/student/courses");

  return (
    <PortalPage title="My Courses" description="Everything you are enrolled in, with your progress in each course.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : (
        <DataTable
          caption="Your courses"
          rows={rowsOf<EnrollmentLike>(result.data)}
          rowKey={(row, index) => row.id ?? `${row.courseId}-${index}`}
          columns={columns(timeZone)}
          empty={{
            icon: BookOpen,
            title: "No courses yet",
            description: "Once your admission is confirmed, your courses appear here.",
            action: (
              <ButtonLink href="/portal/student/discover" size="sm">
                Discover courses
              </ButtonLink>
            ),
          }}
        />
      )}
    </PortalPage>
  );
}

function columns(timeZone: string | null): Column<EnrollmentLike>[] {
  return [
    {
      key: "course",
      header: "Course",
      cell: (row) => (
        <Link href={`/portal/student/courses/${row.courseId}`} className="font-semibold text-ink underline-offset-4 hover:text-red-700 hover:underline">
          {courseLabel(row)}
        </Link>
      ),
    },
    { key: "code", header: "Code", hideOnMobile: true, cell: (row) => row.course?.code ?? row.code ?? "—" },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    { key: "payment", header: "Payment", cell: (row) => (row.paymentStatus ? <StatusBadge status={row.paymentStatus} /> : "—") },
    { key: "progress", header: "Progress", className: "whitespace-nowrap", cell: (row) => `${Math.round(num(row.progressPct))}%` },
    { key: "grade", header: "Final grade", hideOnMobile: true, cell: (row) => (row.finalGrade == null ? "—" : formatNumber(row.finalGrade)) },
    {
      key: "enrolled",
      header: "Enrolled",
      hideOnMobile: true,
      cell: (row) => (row.enrolledAt ? <time {...dateAttributes(row.enrolledAt)}>{formatDate(row.enrolledAt, timeZone)}</time> : "—"),
    },
  ];
}
