import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, Badge } from "@/components/ui";
import { DataTable, PageLoadError, StatusBadge } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

type UserRow = {
  id: string; firstName: string; lastName: string; email: string; roleKey: string;
  divisionName: string | null; status: string; lastLoginAt: string | null; createdAt: string;
};
type Division = { id: string; name: string; code: string };

export default async function UsersPage() {
  await requireAdminPage("/admin/users");
  const [userList, divisionList] = await Promise.all([
    load<UserRow[]>("/api/admin/users", { pageSize: 100 }),
    load<Division[]>("/api/admin/divisions"),
  ]);
  if (!userList.ok) return <PageLoadError title="Users" error={userList.error} />;
  if (!divisionList.ok) return <PageLoadError title="Users" error={divisionList.error} />;
  const users = userList.data;
  const divisions = divisionList.data;
  return (
    <PortalPage title="Users" description="Accounts, roles and status. Suspending or deactivating an account revokes its sessions immediately.">
      <Card className="mb-6">
        <CardBody>
          <JsonForm
            path="/api/admin/users"
            submitLabel="Create account"
            title="Create an account"
            intro="A temporary password is generated and shown once; the user must change it at first sign-in."
            successText="Account created."
            fields={[
              { name: "firstName", label: "First name", required: true },
              { name: "lastName", label: "Last name", required: true },
              { name: "email", label: "Email", type: "email", required: true },
              { name: "phone", label: "Phone" },
              {
                name: "roleKey", label: "Role", type: "select", required: true,
                options: [
                  { value: "STUDENT", label: "Student" },
                  { value: "MENTOR", label: "Mentor" },
                  { value: "ACADEMIC_MANAGER", label: "Academic Manager (Super Admin only)" },
                ],
              },
              { name: "divisionId", label: "Division", type: "select", required: true, options: divisions.map((d) => ({ value: d.id, label: d.name })) },
            ]}
          />
        </CardBody>
      </Card>
      <DataTable<UserRow>
        caption="User accounts"
        rows={users}
        rowKey={(u) => u.id}
        columns={[
          { key: "name", header: "Name", cell: (u) => <span className="font-medium text-ink">{u.firstName} {u.lastName}<span className="block text-xs font-normal text-muted">{u.email}</span></span> },
          { key: "role", header: "Role", cell: (u) => <Badge variant="neutral">{u.roleKey.replace(/_/g, " ")}</Badge> },
          { key: "division", header: "Division", cell: (u) => u.divisionName ?? "—" },
          { key: "status", header: "Status", cell: (u) => <StatusBadge status={u.status} size="sm" /> },
          { key: "joined", header: "Joined", cell: (u) => formatDate(u.createdAt), hideOnMobile: true },
          {
            key: "actions", header: "Actions", cell: (u) => (
              <span className="flex flex-wrap gap-2">
                {u.status !== "ACTIVE"
                  ? <ActionButton path={`/api/admin/users/${u.id}/status`} body={{ status: "ACTIVE", reason: "Reactivated from the user directory" }} label="Activate" size="sm" />
                  : <ActionButton path={`/api/admin/users/${u.id}/status`} body={{ status: "SUSPENDED", reason: "Suspended from the user directory" }} label="Suspend" size="sm" confirm="Suspending revokes all sessions of this account. Continue?" />}
                <ActionButton path={`/api/admin/users/${u.id}/reset-password`} body={{ reason: "Administrator reset" }} label="Reset password" size="sm" variant="outline" confirm="A new temporary password will be generated and all sessions revoked." />
              </span>
            ),
          },
        ]}
      />
    </PortalPage>
  );
}
