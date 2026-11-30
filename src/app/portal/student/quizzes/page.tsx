import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Alert, PortalPage } from "@/components/ui";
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

export default function QuizzesPage() {
  return (
    <Deferred>
      <Quizzes />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Quizzes() {
  // The list is built from the enrolled courses, each with its own quizzes.
  const [content, user] = await Promise.all([loadCourseContent(), sessionUser()]);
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

  return (
    <PortalPage title="Quizzes" description="Practice quizzes and graded tests of your courses.">
      <div className="flex flex-col gap-6">
        {content.failed > 0 && (
          <Alert variant="warning" title="Some courses could not be loaded">
            <p>Quizzes of {content.failed} course{content.failed === 1 ? "" : "s"} are missing right now. Try again in a moment.</p>
          </Alert>
        )}
        <DataTable
          caption="Your quizzes"
          rows={rows}
          rowKey={(row) => row.quiz.id}
          columns={columns()}
          empty={{ icon: ListChecks, title: "No quizzes yet", description: "Quizzes appear here when your mentor adds them to a course." }}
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
