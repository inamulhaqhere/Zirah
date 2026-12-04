import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Alert } from "@/components/ui";
import { DecisionPanel } from "@/components/portal/admin/decision-panel";
import { applicationDetail } from "@/lib/services/admissions";

const EVENT_LABEL: Record<string, string> = {
  STARTED: "Started the application",
  STEP: "Saved a step",
  RESUMED: "Reopened a saved draft",
  SUBMITTED: "Submitted",
  DECIDED: "Decision recorded",
  CONVERTED: "Converted to a student",
};

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireAdminPage("/admin/applications");
  const { id } = await params;

  let app;
  try {
    app = await applicationDetail(user, id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "This application could not be loaded.";
    return (
      <PortalPage title="Application">
        <Alert variant="danger" title="Not available">{message}</Alert>
        <Link href="/admin/applications" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Back to applications
        </Link>
      </PortalPage>
    );
  }

  const name = [app.firstName, app.lastName].filter(Boolean).join(" ") || "Unnamed applicant";

  return (
    <PortalPage
      title={name}
      description={`${app.reference} · applied ${when(app.createdAt)}`}
      actions={<Link href="/admin/applications" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent"><ArrowLeft className="size-4" aria-hidden /> Queue</Link>}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="rounded-card border border-border bg-surface p-5" aria-labelledby="applicant-details">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="applicant-details" className="font-display text-lg text-text">Applicant</h2>
              <Badge variant={app.status === "ADMITTED" ? "green" : app.status === "DECLINED" ? "red" : app.status === "SUBMITTED" ? "blue" : "amber"}>
                {app.status.replace(/_/g, " ").toLowerCase()}
              </Badge>
            </div>
            <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              {[
                ["Email", app.email ?? "—"],
                ["Phone", app.phone ?? "—"],
                ["Division", app.divisionCode ?? "—"],
                ["Course", app.course ? `${app.course.title} · ${app.course.currency} ${app.course.price}` : "Not chosen"],
                ["Availability", app.availability ?? "—"],
                ["Preferred timing", app.preferredTiming ?? "—"],
                ["City", app.city ?? "—"],
                ["Date of birth", app.dateOfBirth ?? "—"],
                ["ID number", app.identityNumber ?? "—"],
                ["Guardian", app.guardianName ? `${app.guardianName}${app.guardianPhone ? ` · ${app.guardianPhone}` : ""}` : "—"],
                ["Heard about us", app.heardAbout ?? "—"],
                ["Submitted", app.submittedAt ? when(app.submittedAt) : "Not submitted"],
                ["Decided", app.decidedAt ? `${when(app.decidedAt)}${app.decidedBy ? ` by ${app.decidedBy}` : ""}` : "—"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs uppercase tracking-wide text-subtle">{label}</dt>
                  <dd className="mt-0.5 break-words text-text">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-card border border-border bg-surface p-5" aria-labelledby="application-text">
            <h2 id="application-text" className="font-display text-lg text-text">What they wrote</h2>
            <div className="mt-4 space-y-4 text-sm leading-relaxed">
              <div>
                <p className="text-xs uppercase tracking-wide text-subtle">Education</p>
                <p className="mt-1 whitespace-pre-line text-text">{app.education || "—"}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-subtle">Why this course</p>
                <p className="mt-1 whitespace-pre-line text-text">{app.motivation || "—"}</p>
              </div>
              {app.decisionNote ? (
                <div>
                  <p className="text-xs uppercase tracking-wide text-subtle">Decision note</p>
                  <p className="mt-1 whitespace-pre-line text-text">{app.decisionNote}</p>
                </div>
              ) : null}
            </div>
          </section>

          <section className="rounded-card border border-border bg-surface p-5" aria-labelledby="application-documents">
            <h2 id="application-documents" className="font-display text-lg text-text">Attachments</h2>
            {app.documents.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No photo or documents were attached.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {app.documents.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                    <span className="min-w-0 break-words text-text">
                      <span className="mr-2 rounded-full bg-mist px-2 py-0.5 text-xs font-semibold uppercase text-muted">{doc.kind === "PHOTO" ? "Photo" : "Doc"}</span>
                      {doc.fileName}
                      <span className="ml-2 text-xs text-subtle">{Math.max(1, Math.round(doc.sizeBytes / 1024))} KB</span>
                    </span>
                    <a
                      href={`/api/admin/applications/${app.id}/documents/${doc.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-sm font-medium text-accent underline-offset-4 hover:underline"
                    >
                      Open
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-card border border-border bg-surface p-5" aria-labelledby="application-timeline">
            <h2 id="application-timeline" className="font-display text-lg text-text">Activity</h2>
            <ol className="mt-4 space-y-2.5 text-sm">
              {app.events.map((event, index) => (
                <li key={`${event.type}-${event.at}-${index}`} className="flex items-baseline justify-between gap-4 border-b border-border pb-2.5 last:border-0 last:pb-0">
                  <span className="text-text">{EVENT_LABEL[event.type] ?? event.type}</span>
                  <span className="tabular-nums text-xs text-subtle">{when(event.at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <DecisionPanel
          id={app.id}
          status={app.status}
          decisionNote={app.decisionNote}
          canConvert={app.status === "ADMITTED"}
          converted={Boolean(app.studentId)}
          convertedStudentId={app.studentId}
        />
      </div>
    </PortalPage>
  );
}
