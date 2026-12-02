import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, CardHeader, FilterTabs, PaginationLinks } from "@/components/ui";
import { DataTable, PageLoadError, StatusBadge, type SortDirection } from "@/components/portal";
import { ClassRowActions, NewClassPanel } from "@/components/admin/class-console";
import { load } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";
import type { Person } from "@/lib/client/admin-types";

export const metadata: Metadata = { title: "Classes" };

type ClassRow = {
  id: string;
  title: string;
  type: string;
  status: "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED";
  startsAt: string;
  endsAt: string;
  meetingUrl: string | null;
  batch: { id: string; name: string; code: string };
  course: { id: string; title: string; code: string };
  mentor: { id: string; firstName: string; lastName: string };
};

type BatchOption = { id: string; name: string; code: string; status: string; mentors: { mentor: Person }[] };

const PAGE_SIZE = 15;
const STATUSES = [
  { value: "", label: "All" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "LIVE", label: "Live" },
  { value: "ENDED", label: "Ended" },
  { value: "CANCELLED", label: "Revoked" },
] as const;

function sortClasses(rows: ClassRow[], column: string, dir: SortDirection): ClassRow[] {
  const sign = dir === "asc" ? 1 : -1;
  const pick = (row: ClassRow) => {
    switch (column) {
      case "mentor":
        return `${row.mentor.firstName} ${row.mentor.lastName}`;
      case "title":
        return row.title;
      case "batch":
        return row.batch.name;
      default:
        return row.startsAt;
    }
  };
  return [...rows].sort((a, b) => pick(a).localeCompare(pick(b)) * sign);
}

function matchesQuery(row: ClassRow, query: string): boolean {
  if (!query) return true;
  const needle = query.trim().toLowerCase();
  return [row.title, row.batch.name, row.batch.code, row.course.title, row.mentor.firstName, row.mentor.lastName]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

export default async function ClassesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("/admin/classes");
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const status = read("status");
  const query = read("q");
  const sortColumn = read("sort") || "startsAt";
  const sortDir: SortDirection = read("dir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(read("page")) || 1);

  const [sessionLoad, batchLoad, mentorLoad] = await Promise.all([
    load<ClassRow[]>("/api/sessions"),
    load<BatchOption[]>("/api/batches"),
    load<Person[]>("/api/admin/users", { roleKey: "MENTOR", pageSize: 100 }),
  ]);
  if (!sessionLoad.ok) return <PageLoadError title="Classes" error={sessionLoad.error} />;
  if (!batchLoad.ok) return <PageLoadError title="Classes" error={batchLoad.error} />;
  if (!mentorLoad.ok) return <PageLoadError title="Classes" error={mentorLoad.error} />;

  const all = sessionLoad.data;
  const filtered = sortClasses(
    all.filter((row) => (status ? row.status === status : true)).filter((row) => matchesQuery(row, query)),
    sortColumn,
    sortDir,
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const activeBatches = batchLoad.data.filter((batch) => batch.status !== "COMPLETED");
  const counts = {
    all: all.length,
    SCHEDULED: all.filter((row) => row.status === "SCHEDULED").length,
    LIVE: all.filter((row) => row.status === "LIVE").length,
    ENDED: all.filter((row) => row.status === "ENDED").length,
    CANCELLED: all.filter((row) => row.status === "CANCELLED").length,
  };

  const hrefFor = (patch: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams();
    const merged: Record<string, string | number | undefined> = {
      status,
      q: query,
      sort: sortColumn,
      dir: sortDir,
      page: current,
      ...patch,
    };
    if (!("page" in patch)) merged.page = 1;
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== "" && !(key === "page" && Number(value) === 1)) next.set(key, String(value));
    }
    const search = next.toString();
    return `/admin/classes${search ? `?${search}` : ""}`;
  };

  return (
    <PortalPage
      eyebrow="Learning"
      title="Classes"
      description="Every session across your batches. Schedule a new one, move it, or revoke it when a mentor cannot make it."
      actions={
        <Link href="/admin/classes?status=LIVE" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent hover:underline">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden />
          {counts.LIVE} live now
        </Link>
      }
    >
      <div className="mb-6">
        <NewClassPanel
          batches={activeBatches.map((batch) => ({
            id: batch.id,
            label: `${batch.name} · ${batch.code}`,
            mentors: batch.mentors.map((m) => ({ id: m.mentor.id, label: `${m.mentor.firstName} ${m.mentor.lastName}` })),
          }))}
          mentors={mentorLoad.data.map((m) => ({ id: m.id, label: `${m.firstName} ${m.lastName}` }))}
        />
      </div>

      <Card>
        <CardHeader
          title={<>All sessions <span className="text-muted tabular-nums">({filtered.length})</span></>}
          description="Newest first. Revoking keeps the record and tells enrolled students the class is off."
        />
        <CardBody className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <FilterTabs
              label="Filter by status"
              active={status}
              href={(value) => hrefFor({ status: value })}
              items={STATUSES.map((item) => ({
                value: item.value,
                label: item.label,
                count: counts[(item.value || "all") as keyof typeof counts],
              }))}
            />
            <form action="/admin/classes" method="get" className="flex min-h-11 items-center gap-2" role="search">
              {sortColumn !== "startsAt" ? <input type="hidden" name="sort" value={sortColumn} /> : null}
              {read("dir") ? <input type="hidden" name="dir" value={sortDir} /> : null}
              {status ? <input type="hidden" name="status" value={status} /> : null}
              <label htmlFor="class-search" className="sr-only">
                Search classes
              </label>
              <input
                id="class-search"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="Batch, course or mentor"
                className="h-11 w-full min-w-0 rounded-control border border-ink-200 bg-white px-3 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:w-64"
              />
              <button type="submit" className="h-11 shrink-0 rounded-control border border-ink-200 px-4 text-sm font-semibold text-ink hover:bg-ink-50">
                Search
              </button>
            </form>
          </div>

          <DataTable<ClassRow>
            caption="Class sessions"
            rows={rows}
            rowKey={(row) => row.id}
            empty={{
              title: query || status ? "No session matches this filter" : "No sessions scheduled yet",
              description: query || status ? "Clear the search or pick another status." : "Schedule the first class above and it shows up here and in the students' calendars.",
            }}
            sort={{
              column: sortColumn,
              dir: sortDir,
              href: (column, dir) => hrefFor({ sort: column, dir }),
            }}
            columns={[
              {
                key: "title",
                header: "Class",
                sortable: true,
                cell: (row) => (
                  <span className="flex flex-col">
                    <span className="font-medium text-ink">{row.title}</span>
                    <span className="text-xs text-muted">
                      {row.batch.name} · {row.course.code}
                    </span>
                  </span>
                ),
              },
              {
                key: "startsAt",
                header: "When",
                sortable: true,
                cell: (row) => (
                  <span className="whitespace-nowrap tabular-nums">
                    {formatDate(row.startsAt)}
                    <span className="block text-xs text-muted">
                      {formatTime(row.startsAt)} – {formatTime(row.endsAt)}
                    </span>
                  </span>
                ),
              },
              {
                key: "mentor",
                header: "Mentor",
                sortable: true,
                cell: (row) => `${row.mentor.firstName} ${row.mentor.lastName}`,
              },
              { key: "status", header: "Status", cell: (row) => (
                <StatusBadge status={row.status}>{row.status === "CANCELLED" ? "Revoked" : undefined}</StatusBadge>
              ) },
              {
                key: "actions",
                header: <span className="sr-only">Actions</span>,
                hideOnMobile: false,
                cell: (row) => <ClassRowActions session={row} />,
              },
            ]}
          />

          {pageCount > 1 ? (
            <PaginationLinks page={current} pageCount={pageCount} href={(target) => hrefFor({ page: target })} total={filtered.length} pageSize={PAGE_SIZE} />
          ) : null}
        </CardBody>
      </Card>
    </PortalPage>
  );
}

