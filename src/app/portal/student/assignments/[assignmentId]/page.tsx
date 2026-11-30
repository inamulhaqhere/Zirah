import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, Clock, FileText, RotateCcw } from "lucide-react";
import { Card, CardBody, CardHeader, PortalPage, StatCard } from "@/components/ui";
import { Deferred, LoadError, StatusBadge } from "@/components/portal";
import { SubmitAssignmentForm } from "@/components/portal/student/submit-assignment-form";
import { dateAttributes, formatDateTime, formatNumber, formatScore } from "@/lib/client/format";
import { sessionUser } from "@/lib/client/server";
import { findContentPart, loadCourseContent } from "@/lib/client/student-data";
import { assignmentState, assignmentStateLabel, courseLabel, safeUrl, submissionOf, type AssignmentItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Assignment" };

interface AssignmentPageProps {
  params: Promise<{ assignmentId: string }>;
}

export default function AssignmentPage({ params }: AssignmentPageProps) {
  return (
    <Deferred>
      <Assignment params={params} />
    </Deferred>
  );
}

// `params` is read inside the Suspense boundary set by `Deferred`.
async function Assignment({ params }: AssignmentPageProps) {
  const { assignmentId } = await params;
  const [content, user] = await Promise.all([loadCourseContent(), sessionUser()]);
  if (!content.ok) {
    return (
      <PortalPage title="Assignment" breadcrumbs={[{ label: "Assignments", href: "/portal/student/assignments" }, { label: "Assignment" }]}>
        <LoadError error={content.error} />
      </PortalPage>
    );
  }
  const found = findContentPart<AssignmentItem>(content, "assignments", assignmentId);
  if (!found) notFound();

  return (
    <AssignmentView
      assignment={found.item}
      courseTitle={courseLabel({ course: found.content.detail?.course, courseTitle: found.content.detail?.title })}
      timeZone={user?.timezone ?? null}
    />
  );
}

function AssignmentView({ assignment, courseTitle, timeZone }: { assignment: AssignmentItem; courseTitle: string; timeZone: string | null }) {
  const submission = submissionOf(assignment);
  const state = assignmentState(assignment);
  const closed = state === "GRADED" || state === "SCHEDULED";

  return (
    <PortalPage
      title={assignment.title}
      description={courseTitle}
      breadcrumbs={[{ label: "Assignments", href: "/portal/student/assignments" }, { label: assignment.title }]}
    >
      <div className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Status" value={<StatusBadge status={state}>{assignmentStateLabel(state)}</StatusBadge>} />
          <StatCard label="Due" value={assignment.dueAt ? formatDateTime(assignment.dueAt, timeZone) : "—"} hint={assignment.allowLate === false ? "Late submissions not accepted" : "Late submissions accepted"} />
          <StatCard label="Maximum score" value={assignment.maxScore == null ? "—" : formatNumber(assignment.maxScore)} />
          <StatCard label="Your score" value={submission?.score == null ? "—" : formatScore(submission.score, assignment.maxScore)} />
        </div>

        <Card>
          <CardHeader as="h2" title="Instructions" />
          <CardBody className="flex flex-col gap-4">
            {assignment.description ? (
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink-700">{assignment.description}</p>
            ) : (
              <p className="text-sm text-muted">Your mentor has not added written instructions for this assignment.</p>
            )}
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="font-semibold text-muted">Type</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 text-ink">
                  <FileText className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
                  {assignment.type === "URL" ? "A link" : assignment.type === "FILE" ? "A file" : "Written text"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-muted">Opens</dt>
                <dd className="mt-0.5 text-ink">
                  {assignment.availableFrom ? <time {...dateAttributes(assignment.availableFrom)}>{formatDateTime(assignment.availableFrom, timeZone)}</time> : "Now"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-muted">Late penalty</dt>
                <dd className="mt-0.5 text-ink">{assignment.allowLate === false ? "Not accepted" : `${Number(assignment.latePenaltyPct ?? 0)}%`}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        {submission && (
          <Card>
            <CardHeader
              as="h2"
              title="Your submission"
              actions={<StatusBadge status={submission.status} />}
            />
            <CardBody className="flex flex-col gap-3 text-sm">
              <p className="text-muted">
                <Clock className="mr-1.5 inline size-4" strokeWidth={1.75} aria-hidden />
                Submitted {submission.submittedAt ? <time {...dateAttributes(submission.submittedAt)}>{formatDateTime(submission.submittedAt, timeZone)}</time> : ""}
                {submission.version ? ` · version ${submission.version}` : ""}
              </p>
              {submission.text && <p className="whitespace-pre-wrap text-ink">{submission.text}</p>}
              {submission.url && safeUrl(submission.url) && (
                <a href={safeUrl(submission.url)} target="_blank" rel="noopener noreferrer" className="font-medium text-red-700 underline-offset-4 hover:underline">
                  Open your link
                </a>
              )}
              {(submission.fileAssetId || submission.file?.id) && (
                <a
                  href={`/api/files/${submission.fileAssetId ?? submission.file?.id}`}
                  className="font-medium text-red-700 underline-offset-4 hover:underline"
                >
                  Download your file{submission.fileName ? ` (${submission.fileName})` : ""}
                </a>
              )}
              {submission.feedback && (
                <div className="rounded-card border border-line bg-mist/60 p-4">
                  <p className="font-semibold text-ink">Feedback from your mentor</p>
                  <p className="mt-1 whitespace-pre-wrap text-ink-700">{submission.feedback}</p>
                </div>
              )}
            </CardBody>
          </Card>
        )}

        <Card>
          <CardHeader
            as="h2"
            title={submission ? "Submit again" : "Submit your work"}
            description={submission ? "Your mentor sees the latest version." : undefined}
          />
          <CardBody>
            {closed ? (
              <p className="flex items-center gap-2 text-sm text-muted">
                <CircleCheck className="size-4 text-success-600" strokeWidth={1.75} aria-hidden />
                {state === "GRADED" ? "This assignment has been graded." : "This assignment is not open yet."}
              </p>
            ) : submission ? (
              <SubmitAgain assignmentId={assignment.id} type={assignment.type} />
            ) : (
              <SubmitAssignmentForm assignmentId={assignment.id} type={assignment.type} />
            )}
          </CardBody>
        </Card>
      </div>
    </PortalPage>
  );
}

/** A resubmission is an explicit choice, so it starts collapsed behind a button. */
function SubmitAgain({ assignmentId, type }: { assignmentId: string; type?: string | null }) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink">
        <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden />
        Submit a new version
      </summary>
      <div className="mt-5">
        <SubmitAssignmentForm assignmentId={assignmentId} type={type} />
      </div>
    </details>
  );
}
