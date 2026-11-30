import type { Metadata } from "next";
import { CircleCheck, Download, ExternalLink, FlaskConical } from "lucide-react";
import { Alert, Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, PortalPage } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { LabActions } from "@/components/portal/student/lab-actions";
import { formatMinutes } from "@/lib/client/format";
import { aiFlagLabels, checklist, completionOf, detailPart, safeUrl, stringList, type LabItem } from "@/lib/client/student";
import { loadCourseContent } from "@/lib/client/student-data";

export const metadata: Metadata = { title: "Labs" };

interface LabRow {
  lab: LabItem;
  courseTitle: string;
}

export default function LabsPage() {
  return (
    <Deferred>
      <Labs />
    </Deferred>
  );
}

// The labs of every enrolled course, each loaded with its course content.
async function Labs() {
  const content = await loadCourseContent();
  if (!content.ok) {
    return (
      <PortalPage title="Labs" description="Hands-on work: what to prepare, what to build and how to hand it in.">
        <LoadError error={content.error} />
      </PortalPage>
    );
  }

  const rows: LabRow[] = [];
  for (const item of content.items) {
    const courseTitle = item.detail?.course?.title ?? item.detail?.title ?? "";
    for (const lab of detailPart<LabItem>(item.detail, "labs")) rows.push({ lab, courseTitle });
  }
  rows.sort((a, b) => a.courseTitle.localeCompare(b.courseTitle) || (Number(a.lab.order) || 0) - (Number(b.lab.order) || 0));

  return (
    <PortalPage title="Labs" description="Hands-on work: what to prepare, what to build and how to hand it in.">
      {rows.length === 0 ? (
        <EmptyState icon={FlaskConical} title="No labs yet" description="Labs appear here when your mentor adds them to a course." />
      ) : (
        <div className="flex flex-col gap-6">
          {content.failed > 0 && (
            <Alert variant="warning" title="Some courses could not be loaded">
              <p>Labs of {content.failed} course{content.failed === 1 ? "" : "s"} are missing right now. Try again in a moment.</p>
            </Alert>
          )}
          {rows.map(({ lab, courseTitle }) => (
            <LabCard key={lab.id} lab={lab} courseTitle={courseTitle} />
          ))}
        </div>
      )}
    </PortalPage>
  );
}

function LabCard({ lab, courseTitle }: LabRow) {
  const completion = completionOf(lab);
  const objectives = stringList(lab.objectives);
  const ready = checklist(lab.readinessChecklist);
  const flags = aiFlagLabels(completion?.aiFlags);
  const download = lab.fileAssetId ? `/api/files/${lab.fileAssetId}` : undefined;
  const external = safeUrl(lab.externalUrl);
  const status = completion?.status ?? null;

  return (
    <Card>
      <CardHeader
        as="h2"
        title={lab.title}
        description={courseTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {lab.estimatedMinutes ? <Badge variant="neutral">{formatMinutes(lab.estimatedMinutes)}</Badge> : null}
            <Badge variant={status ? "blue" : "neutral"}>{status ? status.replace("_", " ").toLowerCase() : "Not started"}</Badge>
          </div>
        }
      />
      <CardBody className="flex flex-col gap-5">
        {lab.description && <p className="text-sm leading-relaxed text-ink-700">{lab.description}</p>}

        <div className="grid gap-6 md:grid-cols-2">
          {objectives.length > 0 && (
            <section aria-labelledby={`lab-${lab.id}-objectives`}>
              <h3 id={`lab-${lab.id}-objectives`} className="text-sm font-semibold text-ink">
                What you will learn
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink-700">
                {objectives.map((objective, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-red" aria-hidden />
                    {objective}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {ready.length > 0 && (
            <section aria-labelledby={`lab-${lab.id}-ready`}>
              <h3 id={`lab-${lab.id}-ready`} className="text-sm font-semibold text-ink">
                Before you start
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink-700">
                {ready.map((item, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-success-600" strokeWidth={1.75} aria-hidden />
                    <span>
                      {item.label}
                      {item.url && safeUrl(item.url) && (
                        <>
                          {" "}
                          <a href={safeUrl(item.url)} target="_blank" rel="noopener noreferrer" className="font-medium text-red-700 underline-offset-4 hover:underline">
                            Open link
                          </a>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {download && (
            <ButtonLink href={download} variant="secondary" size="sm" leftIcon={<Download />}>
              Download lab files
            </ButtonLink>
          )}
          {external && (
            <ButtonLink href={external} variant="secondary" size="sm" leftIcon={<ExternalLink />} newTab rel="noopener noreferrer">
              Open lab environment
            </ButtonLink>
          )}
        </div>

        {completion && (
          <div className="flex flex-col gap-3 rounded-card border border-line bg-mist/60 p-4">
            {completion.notes && (
              <p className="text-sm text-ink-700">
                <span className="font-semibold text-ink">Your note: </span>
                {completion.notes}
              </p>
            )}
            {flags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="amber">AI flag — pending mentor review</Badge>
                <span className="text-sm text-muted">{flags.join(" · ")}</span>
              </div>
            )}
            {completion.evaluationNotes && (
              <p className="text-sm text-ink-700">
                <span className="font-semibold text-ink">Mentor review: </span>
                {completion.evaluationNotes}
              </p>
            )}
          </div>
        )}

        <LabActions labId={lab.id} status={status} />
      </CardBody>
    </Card>
  );
}
