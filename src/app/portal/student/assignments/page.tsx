import type { Metadata } from "next";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { FilterTabs, ListToolbar, PortalPage } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { dateAttributes, dueState, formatDateTime, formatNumber, formatScore } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { assignmentState, assignmentStateLabel, courseLabel, submissionOf, type AssignmentItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Assignments" };

type Search = Record<string, string | string[] | undefined>;

const TABS = [
  { value: "", label: "All" },
  { value: "todo", label: "To do" },
  { value: "submitted", label: "Submitted" },
  { value: "graded", label: "Graded" },
] as const;

function one(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

export default function AssignmentsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Deferred>
      <Assignments search={searchParams} />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Assignments({ search }: { search: Promise<Search> }) {
  const [user, params, result] = await Promise.all([sessionUser(), search, load<unknown[]>("/api/student/assignments")]);
  const timeZone = user?.timezone ?? null;
  const query = one(params.q);
  const tab = one(params.tab);

  const rows: AssignmentItem[] = result.ok ? rowsOf<AssignmentItem>(result.data) : [];

  // "To do" is everything the student still owes: open, closing soon and overdue.
  const tabOf = (row: AssignmentItem) => {
    const state = assignmentState(row);
    if (state === "GRADED") return "graded";
    if (state === "SUBMITTED") return "submitted";
    return "todo";
  };
  const counts = { "": rows.length, todo: 0, submitted: 0, graded: 0 } as Record<string, number>;
  for (const row of rows) counts[tabOf(row)] += 1;

  const needle = query.toLowerCase();
  const visible = rows.filter((row) => {
    if (tab && tabOf(row) !== tab) return false;
    if (!needle) return true;
    return row.title.toLowerCase().includes(needle) || courseLabel(row).toLowerCase().includes(needle);
  });

  const hrefFor = (patch: { q?: string; tab?: string }) => {
    const q = patch.q ?? (patch.tab !== undefined ? query : "");
    const t = patch.tab ?? tab;
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (t) search.set("tab", t);
    const suffix = search.toString();
    return `/portal/student/assignments${suffix ? `?${suffix}` : ""}`;
  };

  return (
    <PortalPage title="Assignments" description="What is due, what you have submitted and what your mentor has graded.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : (
        <div className="flex flex-col gap-4">
          <FilterTabs
            label="Filter assignments by state"
            active={tab}
            items={TABS.map((item) => ({ value: item.value, label: item.label, count: counts[item.value] ?? 0 }))}
            href={(value) => hrefFor({ tab: value })}
          />
          <ListToolbar
            action="/portal/student/assignments"
            query={query}
            placeholder="Search assignments or courses"
            params={{ tab }}
            count={{ shown: visible.length, total: rows.length }}
            clearHref={hrefFor({ q: "" })}
          />
          <DataTable
            caption="Your assignments"
            rows={visible}
            zebra
            rowKey={(row, index) => row.id ?? String(index)}
            columns={columns(timeZone)}
            empty={{
              icon: NotebookPen,
              title: rows.length === 0 ? "No assignments yet" : "Nothing matches",
              description:
                rows.length === 0
                  ? "Assignments appear here when your mentor publishes them."
                  : "Try another word or switch back to All.",
            }}
          />
        </div>
      )}
    </PortalPage>
  );
}

function columns(timeZone: string | null): Column<AssignmentItem>[] {
  return [
    {
      key: "title",
      header: "Assignment",
      cell: (row) => (
        <Link href={`/portal/student/assignments/${row.id}`} className="font-semibold text-ink underline-offset-4 hover:text-red-700 hover:underline">
          {row.title}
        </Link>
      ),
    },
    { key: "course", header: "Course", cell: (row) => courseLabel(row) },
    {
      key: "due",
      header: "Due",
      className: "whitespace-nowrap",
      cell: (row) => (row.dueAt ? <DueLabel dueAt={row.dueAt} timeZone={timeZone} /> : "—"),
    },
    { key: "state", header: "Status", cell: (row) => <StatusBadge status={badgeStatus(row)}>{assignmentStateLabel(assignmentState(row))}</StatusBadge> },
    {
      key: "score",
      header: "Score",
      hideOnMobile: true,
      className: "whitespace-nowrap",
      cell: (row) => {
        const submission = submissionOf(row);
        if (submission?.score == null) return "—";
        return row.maxScore != null ? formatScore(submission.score, row.maxScore) : formatNumber(submission.score);
      },
    },
  ];
}

/** The due time with how long is left, so a deadline reads without arithmetic. */
function DueLabel({ dueAt, timeZone }: { dueAt: unknown; timeZone: string | null }) {
  const due = dueState(dueAt as never);
  if (!due) return <>—</>;
  return (
    <span className="flex flex-col gap-1">
      <time {...dateAttributes(dueAt as never)}>{formatDateTime(dueAt as never, timeZone)}</time>
      <span
        className={
          due.tone === "overdue"
            ? "w-fit rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700"
            : due.tone === "soon"
              ? "w-fit rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent"
              : "w-fit rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted"
        }
      >
        {due.label}
      </span>
    </span>
  );
}

/** An API status with the colour of the student's real situation (e.g. `OVERDUE` is red, `GRADED` green). */
function badgeStatus(row: AssignmentItem): string {
  const state = assignmentState(row);
  if (state === "SUBMITTED") return submissionOf(row)?.status ?? "SUBMITTED";
  return state;
}
