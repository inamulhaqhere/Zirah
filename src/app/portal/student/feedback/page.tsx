import type { Metadata } from "next";
import { MessagesSquare, TriangleAlert } from "lucide-react";
import { Alert, Card, CardBody, CardHeader, EmptyState, PortalPage } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { TeachingFeedbackForm } from "@/components/portal/student/teaching-feedback-form";
import { statusTone } from "@/components/portal/status-badge";
import { Badge } from "@/components/ui";
import { dateAttributes, formatDateTime, labelize, personName } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser, type Loaded } from "@/lib/client/server";
import { detailText, list, mentorsFromSessions, type AlertItem, type FeedbackItem, type SessionItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Feedback" };

export default function FeedbackPage() {
  return (
    <Deferred>
      <Feedback />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Feedback() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const [feedback, alerts, schedule] = await Promise.all([load<unknown[]>("/api/student/feedback"), load<unknown[]>("/api/student/alerts"), load<unknown[]>("/api/student/schedule")]);

  // Mentors are the ones teaching the student's classes.
  const mentors = schedule.ok ? mentorsFromSessions(rowsOf<SessionItem>(schedule.data)) : [];

  return (
    <PortalPage title="Feedback" description="What your mentors and the academic team have shared, and how your classes are going.">
      <div className="flex flex-col gap-6">
        <LoadSection<AlertItem> result={alerts} title="Improvement alerts">
          {(rows) => <AlertsList rows={rows} timeZone={timeZone} />}
        </LoadSection>
        <LoadSection<FeedbackItem> result={feedback} title="Feedback from your mentors">
          {(rows) => <FeedbackList rows={rows} timeZone={timeZone} />}
        </LoadSection>

        <Card>
          <CardHeader as="h2" title="Rate your classes" description="Tell us how teaching went in a month. Every rating helps your mentors improve." />
          <CardBody>
            {!schedule.ok ? (
              <LoadError error={schedule.error} title="We couldn’t load your mentors" />
            ) : (
              <TeachingFeedbackForm mentors={mentors} />
            )}
          </CardBody>
        </Card>
      </div>
    </PortalPage>
  );
}

/** Card around one list endpoint: its error state, empty state or content. */
function LoadSection<T extends { id?: string }>({ result, title, children }: { result: Loaded<unknown[]>; title: string; children: (rows: T[]) => React.ReactNode }) {
  return (
    <Card>
      <CardHeader as="h2" title={title} />
      <CardBody>{result.ok ? children(rowsOf<T>(result.data)) : <LoadError error={result.error} />}</CardBody>
    </Card>
  );
}

function AlertsList({ rows, timeZone }: { rows: AlertItem[]; timeZone: string | null }) {
  if (rows.length === 0) {
    return <EmptyState as="h3" icon={TriangleAlert} title="No alerts" description="If a mentor flags something to work on, it will show up here with the next step." />;
  }
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((alert, index) => (
        <li key={alert.id ?? index} className="rounded-card border border-line p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-ink">{alert.type ? labelize(alert.type) : "Alert"}</p>
            {alert.severity && <Badge variant={statusTone(alert.severity)}>{labelize(alert.severity)}</Badge>}
            {alert.status && <Badge variant="neutral">{labelize(alert.status)}</Badge>}
          </div>
          {(alert.course?.title || alert.courseTitle) && <p className="mt-1 text-sm text-muted">{alert.course?.title || alert.courseTitle}</p>}
          {detailText(alert.details) && <p className="mt-2 text-sm text-ink-700">{detailText(alert.details)}</p>}
          <p className="mt-2 text-xs text-muted">
            <time {...dateAttributes(alert.createdAt)}>{formatDateTime(alert.createdAt, timeZone)}</time>
            {alert.resolvedAt && <span> · resolved {formatDateTime(alert.resolvedAt, timeZone)}</span>}
          </p>
        </li>
      ))}
    </ul>
  );
}

function FeedbackList({ rows, timeZone }: { rows: FeedbackItem[]; timeZone: string | null }) {
  if (rows.length === 0) {
    return <EmptyState as="h3" icon={MessagesSquare} title="No feedback yet" description="Notes and feedback from your mentors on your work will appear here." />;
  }
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map((item, index) => (
        <li key={item.id ?? index} className="py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-ink">{item.author ? personName(item.author) : "Your mentor"}</p>
            {item.category && <Badge variant={item.category === "CONCERN" || item.category === "IMPROVEMENT" ? "amber" : item.category === "PRAISE" ? "green" : "neutral"}>{labelize(item.category)}</Badge>}
          </div>
          {(item.course?.title || item.courseTitle) && <p className="mt-0.5 text-sm text-muted">{item.course?.title || item.courseTitle}</p>}
          <p className="mt-2 text-sm leading-relaxed text-ink-700">{item.message}</p>
          {item.createdAt && (
            <p className="mt-2 text-xs text-muted">
              <time {...dateAttributes(item.createdAt)}>{formatDateTime(item.createdAt, timeZone)}</time>
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
