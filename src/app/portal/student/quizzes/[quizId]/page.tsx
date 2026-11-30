import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ButtonLink, PortalPage } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { QuizTaker } from "@/components/portal/student/quiz-taker";
import { findContentPart, loadCourseContent } from "@/lib/client/student-data";
import { attemptView, inProgressAttempt, list, quizQuestions, type QuizAttempt, type QuizItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Quiz" };

interface QuizPageProps {
  params: Promise<{ quizId: string }>;
}

export default function QuizPage({ params }: QuizPageProps) {
  return (
    <Deferred>
      <Quiz params={params} />
    </Deferred>
  );
}

// `params` is read inside the Suspense boundary set by `Deferred`.
async function Quiz({ params }: QuizPageProps) {
  const { quizId } = await params;
  const content = await loadCourseContent();
  if (!content.ok) {
    return (
      <PortalPage
        title="Quiz"
        breadcrumbs={[{ label: "Quizzes", href: "/portal/student/quizzes" }, { label: "Quiz" }]}
        actions={<BackLink />}
      >
        <LoadError error={content.error} />
      </PortalPage>
    );
  }
  const found = findContentPart<QuizItem>(content, "quizzes", quizId);
  if (!found) notFound();

  const quiz = found.item;
  const courseTitle = found.content.detail?.course?.title ?? found.content.detail?.title ?? undefined;
  const attempts = list<QuizAttempt>(quiz.attempts).map(attemptView).filter((attempt): attempt is NonNullable<typeof attempt> => attempt !== null);

  return (
    <PortalPage
      title={quiz.title}
      description={courseTitle}
      breadcrumbs={[{ label: "Quizzes", href: "/portal/student/quizzes" }, { label: quiz.title }]}
      actions={<BackLink />}
    >
      <QuizTaker
        quizId={quiz.id}
        description={quiz.description ?? undefined}
        questions={quizQuestions(quiz.questions)}
        passingScore={quiz.passingScore}
        timeLimitMinutes={quiz.timeLimitMinutes}
        maxAttempts={quiz.maxAttempts}
        attempts={attempts}
        inProgressId={inProgressAttempt(quiz)?.id ?? null}
      />
    </PortalPage>
  );
}

function BackLink() {
  return (
    <ButtonLink href="/portal/student/quizzes" variant="secondary" size="sm" leftIcon={<ArrowLeft />}>
      All quizzes
    </ButtonLink>
  );
}
