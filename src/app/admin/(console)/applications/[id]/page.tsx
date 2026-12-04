import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Alert } from "@/components/ui";
import { DecisionPanel } from "@/components/portal/admin/decision-panel";
import { DocumentReviewPanel } from "@/components/admin/document-review-panel";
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
      actions={
        <div className="flex flex-wrap items-center gap-4">
          <Link href={`/admin/applications/${app.id}/resume`} className="text-sm font-medium text-accent underline-offset-4 hover:underline">
            Printable résumé
          </Link>
          <Link href="/admin/applications" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent">
            <ArrowLeft className="size-4" aria-hidden /> Queue
          </Link>
        </div>
      }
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
                <p className="text-xs uppercase tracking-wide text-subtle">Education history</p>
                {app.educationEntries.length > 0 ? (
                  <table className="mt-1.5 w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-subtle">
                        <th scope="col" className="py-1 pr-3 font-medium">Qualification</th>
                        <th scope="col" className="py-1 pr-3 font-medium">Institute</th>
                        <th scope="col" className="py-1 pr-3 font-medium">Years</th>
                        <th scope="col" className="py-1 font-medium">Grade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {app.educationEntries.map((entry) => (
                        <tr key={entry.id} className="border-b border-border/60 align-top">
                          <td className="py-1.5 pr-3 text-text">{entry.qualification}</td>
                          <td className="py-1.5 pr-3 text-text">{entry.institute}</td>
                          <td className="py-1.5 pr-3 whitespace-nowrap text-muted">
                            {[entry.yearFrom, entry.yearTo].filter(Boolean).join("–") || "—"}
                          </td>
                          <td className="py-1.5 text-muted">{entry.grade ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="mt-1 text-text">—</p>
                )}
                <p className="mt-1 whitespace-pre-line text-text">{app.education || ""}</p>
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
            <DocumentReviewPanel applicationId={app.id} documents={app.documents} />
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
