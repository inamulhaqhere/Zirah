import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, GraduationCap, TrendingUp } from "lucide-react";
import { FigureStrip, FilterTabs, ListToolbar, Meter, PortalPage } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { ButtonLink } from "@/components/ui";
import { dateAttributes, formatDate, formatNumber, num } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { courseLabel, type EnrollmentLike } from "@/lib/client/student";

export const metadata: Metadata = { title: "My Courses" };

const PATH = "/portal/student/courses";

const FILTERS = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
] as const;

export default function MyCoursesPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  return (
    <Deferred>
      <MyCourses searchParams={searchParams} />
    </Deferred>
  );
}

async function MyCourses({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const [result, params] = await Promise.all([load<unknown[]>("/api/student/courses"), searchParams]);

  if (!result.ok) {
    return (
      <PortalPage title="My Courses" description="Everything you are enrolled in, with your progress in each course.">
        <LoadError error={result.error} />
      </PortalPage>
    );
  }

  const all = rowsOf<EnrollmentLike>(result.data);
  const query = (params.q ?? "").trim().toLowerCase();
  const show = params.show ?? "";

  const filtered = all.filter((row) => {
    if (show === "active" && !isActive(row)) return false;
    if (show === "completed" && isActive(row)) return false;
    if (!query) return true;
    const haystack = [courseLabel(row), row.course?.code ?? row.code, row.status, row.paymentStatus].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(query);
  });

  const withProgress = all.filter((row) => num(row.progressPct) > 0);
  const average = withProgress.length > 0 ? Math.round(withProgress.reduce((sum, row) => sum + num(row.progressPct), 0) / withProgress.length) : 0;
  const completed = all.filter((row) => !isActive(row)).length;

  return (
    <PortalPage title="My Courses" description="Everything you are enrolled in, with your progress in each course.">
      <div className="flex flex-col gap-6">
        <FigureStrip
          items={[
            { label: "Enrolled", value: formatNumber(all.length), note: "Courses on your record" },
            { label: "In progress", value: formatNumber(all.length - completed), note: "Not yet completed", icon: BookOpen },
            { label: "Completed", value: formatNumber(completed), note: "Finished courses", icon: GraduationCap },
            { label: "Average progress", value: `${average}%`, note: "Across courses you have started", icon: TrendingUp },
          ]}
        />

        <div className="flex flex-col gap-3">
          <FilterTabs
            label="Filter courses"
            active={show}
            href={(value) => buildHref({ q: params.q, show: value || undefined })}
            items={FILTERS.map((filter) => ({ value: filter.value, label: filter.label }))}
          />
          <ListToolbar
            action={PATH}
            query={params.q ?? ""}
            params={{ show: show || undefined }}
            placeholder="Search by course, code or status"
            count={{ shown: filtered.length, total: all.length }}
            clearHref={buildHref({ show: show || undefined })}
          />
        </div>

        <DataTable
          caption="Your courses"
          rows={filtered}
          zebra
          rowKey={(row, index) => row.id ?? `${row.courseId}-${index}`}
          columns={columns(timeZone)}
          empty={{
            icon: BookOpen,
            title: all.length === 0 ? "No courses yet" : "No courses match this filter",
            description:
              all.length === 0
                ? "Once your admission is confirmed, your courses appear here."
                : "Clear the search or switch back to All to see every course.",
            action:
              all.length === 0 ? (
                <ButtonLink href="/portal/student/discover" size="sm">
                  Discover courses
                </ButtonLink>
              ) : (
                <ButtonLink href={PATH} size="sm" variant="secondary">
                  Clear filters
                </ButtonLink>
              ),
          }}
        />
      </div>
    </PortalPage>
  );
}

function isActive(row: EnrollmentLike) {
  return row.status !== "COMPLETED" && row.status !== "CANCELLED" && row.status !== "WITHDRAWN";
}

function buildHref(patch: { q?: string; show?: string }) {
  const search = new URLSearchParams();
  if (patch.q) search.set("q", patch.q);
  if (patch.show) search.set("show", patch.show);
  const query = search.toString();
  return query ? `${PATH}?${query}` : PATH;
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
    { key: "payment", header: "Payment", hideOnMobile: true, cell: (row) => (row.paymentStatus ? <StatusBadge status={row.paymentStatus} /> : "—") },
    {
      key: "progress",
      header: "Progress",
      className: "min-w-40",
      cell: (row) => <Meter value={num(row.progressPct)} label={`Progress in ${courseLabel(row)}`} />,
    },
    { key: "grade", header: "Final grade", hideOnMobile: true, cell: (row) => (row.finalGrade == null ? "—" : formatNumber(row.finalGrade)) },
    {
      key: "enrolled",
      header: "Enrolled",
      hideOnMobile: true,
      cell: (row) => (row.enrolledAt ? <time {...dateAttributes(row.enrolledAt)}>{formatDate(row.enrolledAt, timeZone)}</time> : "—"),
    },
  ];
}
