import Link from "next/link";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Progress, FilterTabs, PaginationLinks, RowMenu } from "@/components/ui";
import { DataTable, PageLoadError, type SortDirection } from "@/components/portal";
import { load } from "@/lib/client/server";

type EnrollmentRow = {
  id: string; status: string; progressPct: string | number; finalGrade: string | number | null;
  student: { id: string; firstName: string; lastName: string; email: string };
  course: { id: string; title: string; code: string };
  batch: { id: string; name: string } | null;
  division: { code: string };
};

const PAGE_SIZE = 25;
const STATUS_TABS = ["", "ACTIVE", "APPROVED", "PENDING_APPROVAL", "COMPLETED", "WITHDRAWN"] as const;

type StudentRow = EnrollmentRow;

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string; sort?: string; dir?: string }>;
}) {
  await requireAdminPage("/admin/students");
  const query = await searchParams;
  const loaded = await load<EnrollmentRow[]>("/api/enrollments");
  if (!loaded.ok) return <PageLoadError title="Students" error={loaded.error} />;
  const enrollments = loaded.data;

  const status = query.status ?? "";
  const filtered = status ? enrollments.filter((e) => e.status === status) : enrollments;

  const coursesByStudent = new Map<string, string[]>();
  for (const e of enrollments) {
    const list = coursesByStudent.get(e.student.id) ?? [];
    list.push(e.course.code);
    coursesByStudent.set(e.student.id, list);
  }

  const seen = new Set<string>();
  const students: StudentRow[] = filtered.filter((e) => {
    if (seen.has(e.student.id)) return false;
    seen.add(e.student.id);
    return true;
  });

  const sortKey = query.sort ?? "name";
  const sortDir: SortDirection = query.dir === "asc" ? "asc" : "desc";
  const factor = sortDir === "asc" ? 1 : -1;
  students.sort((a, b) => {
    if (sortKey === "progress") return (Number(a.progressPct) - Number(b.progressPct)) * factor;
    if (sortKey === "status") return a.status.localeCompare(b.status) * factor;
    if (sortKey === "division") return a.division.code.localeCompare(b.division.code) * factor;
    const left = `${a.student.firstName} ${a.student.lastName}`.toLowerCase();
    const right = `${b.student.firstName} ${b.student.lastName}`.toLowerCase();
    return left.localeCompare(right) * factor;
  });

  const pageCount = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const page = Math.min(Math.max(Number(query.page) || 1, 1), pageCount);
  const rows = students.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const hrefFor = (patch: { status?: string; page?: number; sort?: string; dir?: string }) => {
    const merged: Record<string, string | number | undefined> = { status, sort: query.sort, dir: query.dir, page: query.page, ...patch };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) {
      if (value === undefined || value === "") continue;
      if (key === "page" && Number(value) === 1) continue;
      params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `/admin/students?${qs}` : "/admin/students";
  };

  const countFor = (value: string) => {
    const scoped = value ? enrollments.filter((e) => e.status === value) : enrollments;
    return new Set(scoped.map((e) => e.student.id)).size;
  };

  return (
    <PortalPage title="Students" stickyHeader description="Enrolled students within your division scope, with live progress from their enrollments.">
      <FilterTabs
        label="Filter students by enrollment status"
        className="mb-5"
        active={status}
        href={(value) => hrefFor({ status: value, page: undefined })}
        items={STATUS_TABS.map((value) => ({
          value,
          label: value ? value.replace(/_/g, " ").toLowerCase() : "All",
          count: countFor(value),
        }))}
      />
      <DataTable<StudentRow>
        caption="Students"
        rows={rows}
        rowKey={(e) => e.student.id}
        sort={{ column: sortKey, dir: sortDir, href: (column, dir) => hrefFor({ sort: column, dir, page: undefined }) }}
        empty={{ title: status ? "No students with this status" : "No students yet", art: "students", description: status ? "Try another status filter or show all students." : "Enroll students from the Admissions page." }}
        columns={[
          { key: "name", header: "Student", sortable: true, cell: (e) => <Link href={`/admin/students/${e.student.id}`} className="group block rounded font-medium text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"><span className="group-hover:text-accent group-hover:underline underline-offset-4">{e.student.firstName} {e.student.lastName}</span><span className="block text-xs font-normal text-muted">{e.student.email}</span></Link> },
          { key: "division", header: "Division", sortable: true, cell: (e) => <Badge variant="neutral">{e.division.code}</Badge> },
          { key: "courses", header: "Courses", cell: (e) => <span className="text-sm">{coursesByStudent.get(e.student.id)?.join(", ")}</span> },
          { key: "progress", header: "Progress", sortable: true, cell: (e) => <span className="flex min-w-32 items-center gap-2"><Progress value={Number(e.progressPct)} showValue={false} className="flex-1" /><span className="text-xs text-muted tabular-nums">{Math.round(Number(e.progressPct))}%</span></span> },
          { key: "status", header: "Status", sortable: true, cell: (e) => <span className="capitalize">{e.status.replace(/_/g, " ").toLowerCase()}</span> },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            cell: (e) => (
              <RowMenu
                label={`Actions for ${e.student.firstName} ${e.student.lastName}`}
                items={[
                  { label: "Open record", href: `/admin/students/${e.student.id}` },
                  { label: "Email student", href: `mailto:${e.student.email}` },
                ]}
              />
            ),
          },
        ]}
      />
      <PaginationLinks page={page} pageCount={pageCount} total={students.length} pageSize={PAGE_SIZE} href={(next) => hrefFor({ page: next })} />
    </PortalPage>
  );
}
