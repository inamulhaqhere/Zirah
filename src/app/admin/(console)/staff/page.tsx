import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDateTime } from "@/lib/client/format";

type Invitation = {
  id: string; email: string; firstName: string; lastName: string; roleKey: string;
  divisionName: string; status: string; expiresAt: string; createdAt: string;
};
type Division = { id: string; name: string };

export default async function StaffPage() {
  await requireAdminPage("/admin/staff");
  const [invitationList, divisionList] = await Promise.all([
    load<Invitation[]>("/api/admin/invitations", { pageSize: 100 }),
    load<Division[]>("/api/admin/divisions"),
  ]);
  if (!invitationList.ok) return <PageLoadError title="Staff & Invitations" error={invitationList.error} />;
  if (!divisionList.ok) return <PageLoadError title="Staff & Invitations" error={divisionList.error} />;
  const invitations = invitationList.data;
  const divisions = divisionList.data;
  return (
    <PortalPage title="Staff & Invitations" description="Invite mentors and academic managers. The invitation link is shown exactly once.">
      <Card className="mb-6">
        <CardBody>
          <JsonForm
            path="/api/admin/invitations"
            submitLabel="Create invitation"
            title="Invite a staff member"
            fields={[
              { name: "firstName", label: "First name", required: true },
              { name: "lastName", label: "Last name", required: true },
              { name: "email", label: "Email", type: "email", required: true },
              {
                name: "roleKey", label: "Role", type: "select", required: true,
                options: [{ value: "MENTOR", label: "Mentor" }, { value: "ACADEMIC_MANAGER", label: "Academic Manager (Super Admin only)" }],
              },
              { name: "divisionId", label: "Division", type: "select", required: true, options: divisions.map((d) => ({ value: d.id, label: d.name })) },
            ]}
          />
        </CardBody>
      </Card>
      <DataTable<Invitation>
        caption="Staff invitations"
        rows={invitations}
        rowKey={(i) => i.id}
        columns={[
          { key: "name", header: "Invitee", cell: (i) => <span>{i.firstName} {i.lastName}<span className="block text-xs text-muted">{i.email}</span></span> },
          { key: "role", header: "Role", cell: (i) => i.roleKey.replace(/_/g, " ") },
          { key: "division", header: "Division", cell: (i) => i.divisionName },
          { key: "status", header: "Status", cell: (i) => <Badge variant={i.status === "PENDING" ? "amber" : i.status === "ACCEPTED" ? "green" : "neutral"}>{i.status}</Badge> },
          { key: "expires", header: "Expires", cell: (i) => formatDateTime(i.expiresAt) },
          {
            key: "actions", header: "", cell: (i) => i.status === "PENDING" ? (
              <ActionButton path={`/api/admin/invitations/${i.id}`} method="DELETE" label="Revoke" size="sm" variant="outline" confirm="Revoking invalidates the invitation link immediately." />
            ) : null,
          },
        ]}
      />
    </PortalPage>
  );
}
