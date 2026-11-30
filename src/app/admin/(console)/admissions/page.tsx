import { PortalPage, Card, CardHeader, CardBody, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

type EnrollmentRow = {
  id: string; status: string; paymentStatus: string; type: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  course: { id: string; title: string; code: string };
  batch: { id: string; name: string } | null;
  division: { code: string };
};
type CrossRequest = {
  id: string; status: string; languageEvidence: string; createdAt: string;
  student: { firstName: string; lastName: string; email: string };
  course: { title: string; code: string };
  fromDivision: { name: string }; toDivision: { name: string };
};
type Course = { id: string; title: string; code: string; price: string; currency: string; status: string };

export default async function AdmissionsPage() {
  const [enrollmentsLoad, requestsLoad, coursesLoad] = await Promise.all([
    load<EnrollmentRow[]>("/api/enrollments"),
    load<CrossRequest[]>("/api/enrollments/cross-division"),
    load<Course[]>("/api/courses", { status: "PUBLISHED" }),
  ]);
  if (!enrollmentsLoad.ok) return <PageLoadError title="Admissions" error={enrollmentsLoad.error} />;
  if (!requestsLoad.ok) return <PageLoadError title="Admissions" error={requestsLoad.error} />;
  if (!coursesLoad.ok) return <PageLoadError title="Admissions" error={coursesLoad.error} />;
  const enrollments = enrollmentsLoad.data;
  const requests = requestsLoad.data;
  const courses = coursesLoad.data;
  return (
    <PortalPage title="Admissions" description="Enrollments, cross-division approval and manual payment recording. No payment gateway is connected; nothing is auto-approved.">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader as="h2" title="Cross-division requests" description="Language evidence is reviewed by an authorized academic approver of the receiving division." />
          <CardBody>
            <DataTable<CrossRequest>
              caption="Cross-division requests"
              rows={requests}
              rowKey={(r) => r.id}
              empty={{ title: "No cross-division requests" }}
              columns={[
                { key: "student", header: "Student", cell: (r) => <span>{r.student.firstName} {r.student.lastName}<span className="block text-xs text-muted">{r.student.email}</span></span> },
                { key: "course", header: "Course", cell: (r) => `${r.course.code} — ${r.course.title}` },
                { key: "route", header: "Route", cell: (r) => `${r.fromDivision.name} → ${r.toDivision.name}` },
                { key: "evidence", header: "Language evidence", cell: (r) => <details><summary className="cursor-pointer text-muted">View</summary><p className="mt-1 max-w-md whitespace-pre-wrap text-sm">{r.languageEvidence}</p></details> },
                { key: "status", header: "Status", cell: (r) => <Badge variant={r.status === "PENDING" ? "amber" : r.status === "APPROVED" ? "green" : "red"}>{r.status}</Badge> },
                {
                  key: "actions", header: "Decision", cell: (r) => r.status === "PENDING" ? (
                    <span className="flex gap-2">
                      <ActionButton path={`/api/enrollments/cross-division/${r.id}/review`} body={{ decision: "APPROVED" }} label="Approve" size="sm" confirm="Approving creates the enrollment (paid courses still require verified payment)." />
                      <ActionButton path={`/api/enrollments/cross-division/${r.id}/review`} body={{ decision: "REJECTED", note: "Language or eligibility requirements not met." }} label="Reject" size="sm" variant="outline" />
                    </span>
                  ) : null,
                },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <JsonForm
              path="/api/enrollments"
              submitLabel="Create enrollment"
              title="Enroll a student"
              intro="Free courses activate immediately. Paid courses stay payment-pending until a verified manual payment record exists."
              fields={[
                { name: "studentId", label: "Student account ID", required: true, help: "Copy the ID from the user directory (API) until inline search is added." },
                { name: "courseId", label: "Course", type: "select", required: true, options: courses.map((c) => ({ value: c.id, label: `${c.code} — ${c.title}${Number(c.price) > 0 ? ` (${c.price} ${c.currency})` : " (free)"}` })) },
              ]}
            />
          </CardBody>
        </Card>

        <DataTable<EnrollmentRow>
          caption="Enrollments"
          rows={enrollments}
          rowKey={(e) => e.id}
          empty={{ title: "No enrollments yet" }}
          columns={[
            { key: "student", header: "Student", cell: (e) => <span className="font-medium text-ink">{e.student.firstName} {e.student.lastName}<span className="block text-xs font-normal text-muted">{e.student.email}</span></span> },
            { key: "course", header: "Course", cell: (e) => `${e.course.code}` },
            { key: "batch", header: "Batch", cell: (e) => e.batch?.name ?? "—" },
            { key: "status", header: "Status", cell: (e) => <Badge variant={e.status === "ACTIVE" ? "green" : e.status.includes("PENDING") ? "amber" : "neutral"}>{e.status.replace(/_/g, " ")}</Badge> },
            { key: "payment", header: "Payment", cell: (e) => e.paymentStatus.replace(/_/g, " ") },
            {
              key: "actions", header: "Actions", cell: (e) => (
                <span className="flex flex-col gap-2">
                  <span className="flex flex-wrap gap-2">
                    {e.status !== "COMPLETED" && !["WITHDRAWN", "REJECTED"].includes(e.status) && (
                      <ActionButton path={`/api/enrollments/${e.id}/status`} body={{ status: "COMPLETED" }} label="Complete" size="sm" confirm="Mark this enrollment as completed? Certificates can then be issued." />
                    )}
                    {!["WITHDRAWN", "REJECTED", "COMPLETED"].includes(e.status) && (
                      <ActionButton path={`/api/enrollments/${e.id}/status`} body={{ status: "WITHDRAWN", reason: "Withdrawn by academic staff" }} label="Withdraw" size="sm" variant="outline" confirm="Withdraw this student from the course?" />
                    )}
                  </span>
                  {["AWAITING_PAYMENT", "PENDING", "RECORDED"].includes(e.paymentStatus) && (
                    <details>
                      <summary className="cursor-pointer text-xs text-muted">Record external payment</summary>
                      <div className="mt-2 min-w-72">
                        <JsonForm
                          path={`/api/enrollments/${e.id}/payment`}
                          submitLabel="Save payment record"
                          fields={[
                            { name: "amount", label: "Amount", type: "number", required: true, step: "0.01" },
                            { name: "currency", label: "Currency", defaultValue: "PKR", required: true },
                            { name: "providerReference", label: "Bank / receipt reference", required: true },
                            { name: "notes", label: "Notes", type: "textarea" },
                            { name: "verified", label: "Payment verified against the bank/receipt (activates the enrollment)", type: "checkbox" },
                          ]}
                        />
                      </div>
                    </details>
                  )}
                </span>
              ),
            },
          ]}
        />
      </div>
    </PortalPage>
  );
}
