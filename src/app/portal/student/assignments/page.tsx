import type { Metadata } from "next";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { PortalPage } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { dateAttributes, dueState, formatDateTime, formatNumber, formatScore } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { assignmentState, assignmentStateLabel, courseLabel, submissionOf, type AssignmentItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Assignments" };

export default function AssignmentsPage() {
  return (
    <Deferred>
      <Assignments />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Assignments() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown[]>("/api/student/assignments");

  const rows: AssignmentItem[] = result.ok ? rowsOf<AssignmentItem>(result.data) : [];

  return (
    <PortalPage title="Assignments" description="What is due, what you have submitted and what your mentor has graded.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : (
        <DataTable
          caption="Your assignments"
          rows={rows}
          rowKey={(row, index) => row.id ?? String(index)}
          columns={columns(timeZone)}
          empty={{ icon: NotebookPen, title: "No assignments yet", description: "Assignments appear here when your mentor publishes them." }}
        />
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
