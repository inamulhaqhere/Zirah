import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Alert, FilterTabs, ListToolbar, PortalPage } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { formatNumber, formatScore } from "@/lib/client/format";
import { sessionUser } from "@/lib/client/server";
import { attemptsUsed, detailPart, inProgressAttempt, latestAttempt, type QuizItem } from "@/lib/client/student";
import { loadCourseContent } from "@/lib/client/student-data";

export const metadata: Metadata = { title: "Quizzes" };

interface QuizRow {
  quiz: QuizItem;
  courseTitle: string;
}

export default function QuizzesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Deferred>
      <Quizzes search={searchParams} />
    </Deferred>
  );
}

const TABS = [
  { value: "", label: "All" },
  { value: "todo", label: "Not started" },
  { value: "in-progress", label: "In progress" },
  { value: "done", label: "Completed" },
] as const;

function one(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Quizzes({ search }: { search: Promise<Record<string, string | string[] | undefined>> }) {
  // The list is built from the enrolled courses, each with its own quizzes.
  const [content, user, params] = await Promise.all([loadCourseContent(), sessionUser(), search]);
  if (!content.ok) {
    return (
      <PortalPage title="Quizzes" description="Practice quizzes and graded tests of your courses.">
        <LoadError error={content.error} />
      </PortalPage>
    );
  }

  const rows: QuizRow[] = [];
  for (const item of content.items) {
    const title = item.detail?.course?.title ?? item.detail?.title ?? "";
    for (const quiz of detailPart<QuizItem>(item.detail, "quizzes")) rows.push({ quiz, courseTitle: title });
  }
  rows.sort((a, b) => a.courseTitle.localeCompare(b.courseTitle));

  const query = one(params.q);
  const tab = one(params.tab);
  const tabOf = ({ quiz }: QuizRow) => {
    const used = attemptsUsed(quiz);
    if (used === 0) return "todo";
    if (quiz.maxAttempts && used >= Number(quiz.maxAttempts)) return "done";
    return "in-progress";
  };
  const counts: Record<string, number> = { "": rows.length, todo: 0, "in-progress": 0, done: 0 };
  for (const row of rows) counts[tabOf(row)] += 1;

  const needle = query.toLowerCase();
  const visible = rows.filter((row) => {
    if (tab && tabOf(row) !== tab) return false;
    if (!needle) return true;
    return row.quiz.title.toLowerCase().includes(needle) || row.courseTitle.toLowerCase().includes(needle);
  });

  const hrefFor = (patch: { q?: string; tab?: string }) => {
    const q = patch.q ?? (patch.tab !== undefined ? query : "");
    const t = patch.tab ?? tab;
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (t) search.set("tab", t);
    const suffix = search.toString();
    return `/portal/student/quizzes${suffix ? `?${suffix}` : ""}`;
  };

  return (
    <PortalPage title="Quizzes" description="Practice quizzes and graded tests of your courses.">
      <div className="flex flex-col gap-6">
        {content.failed > 0 && (
          <Alert variant="warning" title="Some courses could not be loaded">
            <p>Quizzes of {content.failed} course{content.failed === 1 ? "" : "s"} are missing right now. Try again in a moment.</p>
          </Alert>
        )}
        <FilterTabs
          label="Filter quizzes by progress"
          active={tab}
          items={TABS.map((item) => ({ value: item.value, label: item.label, count: counts[item.value] ?? 0 }))}
          href={(value) => hrefFor({ tab: value })}
        />
        <ListToolbar
          action="/portal/student/quizzes"
          query={query}
          placeholder="Search quizzes or courses"
          params={{ tab }}
          count={{ shown: visible.length, total: rows.length }}
          clearHref={hrefFor({ q: "" })}
        />
        <DataTable
          caption="Your quizzes"
          rows={visible}
          zebra
          rowKey={(row) => row.quiz.id}
          columns={columns()}
          empty={{
            icon: ListChecks,
            title: rows.length === 0 ? "No quizzes yet" : "Nothing matches",
            description: rows.length === 0 ? "Quizzes appear here when your mentor adds them to a course." : "Try another word or switch back to All.",
          }}
        />
      </div>
    </PortalPage>
  );
}

function columns(): Column<QuizRow>[] {
  const linkClass = "font-semibold text-ink underline-offset-4 hover:text-red-700 hover:underline";
  return [
    {
      key: "title",
      header: "Quiz",
      cell: ({ quiz }) => (
        <Link href={`/portal/student/quizzes/${quiz.id}`} className={linkClass}>
          {quiz.title}
        </Link>
      ),
    },
    { key: "course", header: "Course", cell: (row) => row.courseTitle || "—" },
    {
      key: "attempts",
      header: "Attempts",
      className: "whitespace-nowrap",
      cell: ({ quiz }) => `${attemptsUsed(quiz)}${quiz.maxAttempts ? ` / ${formatNumber(quiz.maxAttempts)}` : ""}`,
    },
    {
      key: "score",
      header: "Latest score",
      hideOnMobile: true,
      className: "whitespace-nowrap",
      cell: ({ quiz }) => {
        const latest = latestAttempt(quiz);
        if (!latest) return "—";
        return latest.score == null ? "Awaiting grading" : latest.maxScore ? formatScore(latest.score, latest.maxScore) : formatNumber(latest.score);
      },
    },
    { key: "status", header: "Status", cell: ({ quiz }) => <StatusBadge status={quizStatus(quiz)} /> },
    {
      key: "action",
      header: "Open",
      className: "whitespace-nowrap",
      cell: ({ quiz }) => (
        <Link href={`/portal/student/quizzes/${quiz.id}`} className="font-semibold text-red-700 underline-offset-4 hover:underline">
          {inProgressAttempt(quiz) ? "Continue" : latestAttempt(quiz) ? "View results" : "Start"}
        </Link>
      ),
    },
  ];
}

function quizStatus(quiz: QuizItem): string {
  if (inProgressAttempt(quiz)) return "IN_PROGRESS";
  const latest = latestAttempt(quiz);
  return latest?.status ?? "NOT_STARTED";
}
