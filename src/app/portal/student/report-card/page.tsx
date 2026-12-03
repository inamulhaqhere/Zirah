import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, buttonClasses } from "@/components/ui";
import { Deferred, LoadError, StatusBadge } from "@/components/portal";
import { PrintButton } from "@/components/portal/print-button";
import { dateAttributes, formatDate, formatPercent } from "@/lib/client/format";
import { load, sessionUser } from "@/lib/client/server";

export const metadata: Metadata = { title: "Progress report" };

interface ReportRow {
  course?: { title?: string | null; code?: string | null } | null;
  division?: string | null;
  status?: string | null;
  progressPct?: number | null;
  finalGrade?: number | null;
  gradedCount?: number | null;
  averagePct?: number | null;
  attendanceRate?: number | null;
  certificate?: boolean;
}

interface ReportCard {
  rows?: ReportRow[] | null;
  overall?: { attendanceRate?: number | null; averagePct?: number | null; gradedCount?: number | null } | null;
}

export default function ReportCardPage() {
  return (
    <Deferred>
      <ReportCardView />
    </Deferred>
  );
}

async function ReportCardView() {
  const [user, result] = await Promise.all([
    sessionUser(),
    load<ReportCard>("/api/student/report-card"),
  ]);
  const timeZone = user?.timezone ?? null;
  const data = result.ok ? result.data : null;
  const rows = data?.rows ?? [];
  const overall = data?.overall ?? null;

  if (!result.ok) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <LoadError error={result.error} />
      </div>
    );
  }

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">Zirah Academy</p>
          <h1 className="mt-1 font-display text-3xl leading-tight text-ink">Progress report</h1>
          <p className="mt-1 text-sm text-muted">
            {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Student"}
            {user?.email ? ` · ${user.email}` : ""}
          </p>
          <p className="text-xs text-muted">
            Generated <time {...dateAttributes(new Date())}>{formatDate(new Date(), timeZone)}</time>
          </p>
        </div>
        <div className="print-hide flex items-center gap-2">
          <BackLink />
          <PrintButton />
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Figure label="Overall average" value={formatPercent(overall?.averagePct ?? null)} hint="From graded work only" />
        <Figure label="Attendance" value={formatPercent(overall?.attendanceRate ?? null)} hint="Time present vs scheduled" />
        <Figure label="Graded items" value={String(overall?.gradedCount ?? 0)} hint="Assignments and quizzes marked" />
      </div>

      {rows.length === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-muted">
            No enrolled courses yet, so there is nothing to report. Once a course starts, marks and attendance appear here.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Marks and attendance by course</caption>
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.12em] text-muted">
                <th scope="col" className="px-4 py-3 font-semibold">Course</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Progress</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Average</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Attendance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.course?.code ?? "course"}-${index}`} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{row.course?.title || "Course"}</p>
                    <p className="text-xs text-muted">
                      {[row.course?.code, row.division].filter(Boolean).join(" · ")}
                      {row.certificate ? " · Certificate issued" : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status ?? "ACTIVE"} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink">{formatPercent((row.progressPct ?? 0) / 100)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink">
                    {formatPercent(row.averagePct ?? null)}
                    <span className="block text-[11px] text-muted">
                      {row.gradedCount ? `${row.gradedCount} graded` : "not graded yet"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink">{formatPercent(row.attendanceRate ?? null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <p className="text-xs leading-relaxed text-muted">
        Averages use only work that has been marked, weighted by each item&apos;s maximum score. Courses with nothing marked show no
        average rather than a zero. This report is generated from live records and can be re-printed at any time.
      </p>
    </article>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl leading-none text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </Card>
  );
}

function BackLink() {
  return (
    <Link href="/portal/student" className={buttonClasses({ variant: "ghost", size: "sm" })}>
      <ArrowLeft aria-hidden className="size-4" />
      Overview
    </Link>
  );
}
