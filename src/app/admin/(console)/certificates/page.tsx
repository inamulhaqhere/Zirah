import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, Card, CardBody, ButtonLink } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

type Certificate = {
  id: string; certificateId: string; studentName: string; courseTitle: string; finalGrade: string | null; issueDate: string; status: string; revocationReason: string | null;
  course: { code: string }; division: { name: string }; issuedBy: { firstName: string; lastName: string };
};

export default async function CertificatesPage() {
  await requireAdminPage("/admin/certificates");
  const loaded = await load<Certificate[]>("/api/certificates");
  if (!loaded.ok) return <PageLoadError title="Certificates" error={loaded.error} />;
  const certificates = loaded.data;
  return (
    <PortalPage title="Certificates" description="Issue only for completed enrollments; every revocation and reinstatement is recorded.">
      <div className="mb-5 flex flex-wrap gap-2">
        <ButtonLink href="/admin/certificates/template" variant="secondary" size="sm">Certificate template</ButtonLink>
      </div>
      <Card className="mb-6"><CardBody><details><summary className="cursor-pointer font-semibold text-ink">Issue a certificate</summary><div className="mt-4"><JsonForm path="/api/certificates/issue" submitLabel="Issue certificate" fields={[{ name: "enrollmentId", label: "Completed enrollment ID", required: true, help: "The server rejects incomplete enrollments and duplicate certificates." }]} /></div></details></CardBody></Card>
      <DataTable<Certificate> caption="Issued certificates" rows={certificates} rowKey={(c) => c.id} empty={{ title: "No certificates issued", description: "Complete an enrollment before issuing its certificate." }} columns={[
        { key: "id", header: "Certificate", cell: (c) => <span className="font-medium text-ink">{c.certificateId}<span className="block text-xs font-normal text-muted">{c.division.name}</span></span> },
        { key: "student", header: "Recipient", cell: (c) => c.studentName },
        { key: "course", header: "Course", cell: (c) => <span>{c.course.code}<span className="block text-xs text-muted">{c.courseTitle}</span></span> },
        { key: "issued", header: "Issued", cell: (c) => formatDate(c.issueDate) },
        { key: "status", header: "Status", cell: (c) => <Badge variant={c.status === "ACTIVE" ? "green" : "red"}>{c.status}</Badge> },
        { key: "actions", header: "Actions", cell: (c) => <span className="flex flex-col items-start gap-2"><ButtonLink href={`/api/certificates/${c.id}/pdf`} variant="ghost" size="sm" newTab>View PDF</ButtonLink><details><summary className="cursor-pointer text-sm text-muted">{c.status === "ACTIVE" ? "Revoke" : "Reinstate"}</summary><div className="mt-2 min-w-64"><JsonForm path={`/api/certificates/${c.id}/${c.status === "ACTIVE" ? "revoke" : "reinstate"}`} submitLabel={c.status === "ACTIVE" ? "Revoke certificate" : "Reinstate certificate"} fields={[{ name: "reason", label: "Reason", type: "textarea", required: true }]} /></div></details></span> },
      ]} />
    </PortalPage>
  );
}
