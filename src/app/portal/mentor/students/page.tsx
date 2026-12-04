import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { ListToolbar, PortalPage, Progress, RowMenu } from "@/components/ui";
import { DataTable, ExportCsv, StatusBadge } from "@/components/portal";
import { apiGet } from "@/lib/client/server";

export const metadata: Metadata = { title: "Students" };

type Enrollment = {
  id: string; status: string; progressPct: string | number;
  student: { id: string; firstName: string; lastName: string; email: string; status: string };
  course: { id: string; title: string; code: string };
  batch: { id: string; name: string; code: string } | null;
  risk?: { score: number; level: "high" | "watch" | "ok"; reasons: string[] } | null;
};

const RISK_TONE: Record<string, string> = {
  high: "bg-red-100 text-red-800 border-red-200",
  watch: "bg-amber-100 text-amber-900 border-amber-200",
  ok: "bg-surface text-muted border-line",
};

export default async function MentorStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const batchParam = params.batch;
  const batchId = Array.isArray(batchParam) ? batchParam[0] : batchParam;
  const viewParam = params.view;
  const attentionOnly = (Array.isArray(viewParam) ? viewParam[0] : viewParam) === "attention";
  const all = await apiGet<Enrollment[]>("/api/mentor/students");
  const inBatch = batchId ? all.filter((row) => row.batch?.id === batchId) : all;
  // Stalled: the portal's own risk score (attendance, overdue work, open alerts, progress).
  const needsAttention = (row: Enrollment) => row.risk?.level === "high" || row.risk?.level === "watch";
  const attentionCount = inBatch.filter(needsAttention).length;
  const rosterOf = batchId ? all.find((row) => row.batch?.id === batchId)?.batch?.name : null;
  const qParam = params.q;
  const query = (Array.isArray(qParam) ? qParam[0] : qParam)?.trim() ?? "";
  const base = attentionOnly ? inBatch.filter(needsAttention) : inBatch;
  const needle = query.toLowerCase();
  const enrollments = needle
    ? base.filter(
        (row) =>
          `${row.student.firstName} ${row.student.lastName}`.toLowerCase().includes(needle) ||
          row.student.email.toLowerCase().includes(needle) ||
          row.course.code.toLowerCase().includes(needle) ||
          (row.batch?.name ?? "").toLowerCase().includes(needle),
      )
    : base;
  const keepBatch = batchId ? `&batch=${encodeURIComponent(batchId)}` : "";
  return (
    <PortalPage
      title="Students"
      stickyHeader
      description={rosterOf ? `Roster for ${rosterOf}.` : "Everyone enrolled in your batches, newest first."}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/portal/mentor/students?view=all${keepBatch}`}
            aria-current={attentionOnly ? undefined : "page"}
            className={
              attentionOnly
                ? "inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-muted hover:bg-mist"
                : "inline-flex min-h-11 items-center rounded-control bg-ink px-3 text-sm font-semibold text-white"
            }
          >
            All {inBatch.length}
          </Link>
          <Link
            href={`/portal/mentor/students?view=attention${keepBatch}`}
            aria-current={attentionOnly ? "page" : undefined}
            className={
              attentionOnly
                ? "inline-flex min-h-11 items-center gap-1.5 rounded-control bg-red-700 px-3 text-sm font-semibold text-white"
                : "inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
            }
          >
            Needs attention {attentionCount}
          </Link>
          {batchId ? (
            <Link href="/portal/mentor/students" className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-accent hover:bg-accent-soft">
              Show all students
            </Link>
          ) : null}
          <ExportCsv
            filename={`zirah-roster-${new Date().toISOString().slice(0, 10)}.csv`}
            headers={["Student", "Email", "Course", "Batch", "Progress %", "Risk", "Risk detail", "Status", "Student status"]}
            rows={enrollments.map((e) => [
              `${e.student.firstName} ${e.student.lastName}`,
              e.student.email,
              e.course.code,
              e.batch?.name ?? "",
              Math.round(Number(e.progressPct)),
              e.risk?.level ?? "ok",
              e.risk?.reasons.join("; ") ?? "",
              e.status,
              e.student.status,
            ])}
          />
        </div>
      }
    >
      {attentionOnly && (
        <p className="mb-4 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {attentionCount === 0
            ? "Nobody is behind right now. Every student you teach is active and past the first quarter."
            : "Students with a risk score of 25 or more: attendance, overdue work, open alerts or slow progress. Reach out before they drop off."}
        </p>
      )}
      <ListToolbar
        action="/portal/mentor/students"
        query={query}
        placeholder="Search student, email, course or batch"
        params={{ view: attentionOnly ? "attention" : "", batch: batchId ?? "" }}
        count={{ shown: enrollments.length, total: base.length }}
        clearHref={`/portal/mentor/students?${new URLSearchParams({ ...(attentionOnly ? { view: "attention" } : {}), ...(batchId ? { batch: batchId } : {}) }).toString()}`}
      />
      <DataTable<Enrollment>
        caption="Students in my batches"
        rows={enrollments}
        zebra
        rowKey={(e) => e.id}
        empty={
          attentionOnly
            ? { icon: Users, title: "Nobody needs attention", description: "Every student in this view is active and past the first quarter. Switch to All to see the full roster." }
            : query
              ? { icon: Users, title: "Nothing matches", description: "Try another name, email, course code or batch." }
              : { icon: Users, title: batchId ? "Nobody enrolled in this batch yet" : "No students yet", description: batchId ? "Enrollments appear here once students join this batch." : "Students appear here when they enroll in your batches." }
        }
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
                <Progress value={Number(e.progressPct)} showValue={false} className="w-24" />
                <span className="text-xs text-muted tabular-nums">{Math.round(Number(e.progressPct))}%</span>
              </span>
            ),
          },
          {
            key: "risk", header: "Risk", hideOnMobile: true,
            cell: (e) => {
              const risk = e.risk;
              if (!risk || risk.level === "ok") {
                return <span className="text-xs text-muted">On track</span>;
              }
              return (
                <span
                  className={`inline-flex flex-col gap-0.5 rounded-control border px-2 py-1 text-xs ${RISK_TONE[risk.level] ?? RISK_TONE.ok}`}
                  title={risk.reasons.join(" · ")}
                >
                  <span className="font-semibold">{risk.level === "high" ? "High" : "Watch"} · {risk.score}</span>
                  <span className="text-[11px] leading-tight">{risk.reasons.join(" · ") || "Multiple signals"}</span>
                </span>
              );
            },
          },
          { key: "status", header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            cell: (e) => (
              <RowMenu
                label={`Actions for ${e.student.firstName} ${e.student.lastName}`}
                items={[
                  { label: "Open record", href: `/portal/mentor/students/${e.student.id}` },
                  { label: "Message", href: `mailto:${e.student.email}` },
                  { label: "Grading queue", href: "/portal/mentor/grading" },
                ]}
              />
            ),
          },
        ]}
      />
    </PortalPage>
  );
}
