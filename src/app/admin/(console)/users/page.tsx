import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, Badge, FilterTabs, ListToolbar, PaginationLinks } from "@/components/ui";
import { DataTable, PageLoadError, StatusBadge } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load, loadRaw } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

type UserRow = {
  id: string; firstName: string; lastName: string; email: string; roleKey: string;
  divisionName: string | null; status: string; lastLoginAt: string | null; createdAt: string;
};
type Division = { id: string; name: string; code: string };
type UserList = { data: UserRow[]; total: number; page: number; pageSize: number };

const PATH = "/admin/users";
const PAGE_SIZE = 25;
const ROLES = [
  { value: "", label: "Everyone" },
  { value: "STUDENT", label: "Students" },
  { value: "MENTOR", label: "Mentors" },
  { value: "ACADEMIC_MANAGER", label: "Academic managers" },
] as const;
const STATUSES = [
  { value: "", label: "Any status" },
  { value: "ACTIVE", label: "Active" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "DEACTIVATED", label: "Deactivated" },
] as const;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }>;
}) {
  await requireAdminPage("/admin/users");
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const role = params.role ?? "";
  const status = params.status ?? "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const [userList, divisionList] = await Promise.all([
    loadRaw<UserList>("/api/admin/users", {
      q: query || undefined,
      roleKey: role || undefined,
      status: status || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    load<Division[]>("/api/admin/divisions"),
  ]);
  if (!userList.ok) return <PageLoadError title="Users" error={userList.error} />;
  if (!divisionList.ok) return <PageLoadError title="Users" error={divisionList.error} />;

  const users = userList.data.data;
  const total = userList.data.total;
  const divisions = divisionList.data;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const hrefFor = (patch: { q?: string; role?: string; status?: string; page?: number }) => {
    const search = new URLSearchParams();
    const next = { q: query, role, status, page, ...patch };
    if (next.q) search.set("q", next.q);
    if (next.role) search.set("role", next.role);
    if (next.status) search.set("status", next.status);
    if (next.page && next.page > 1) search.set("page", String(next.page));
    const qs = search.toString();
    return qs ? `${PATH}?${qs}` : PATH;
  };

  return (
    <PortalPage
      title="Users"
      description="Accounts, roles and status. Suspending or deactivating an account revokes its sessions immediately."
      meta={
        <span className="rounded-full bg-ink-100 px-2 py-0.5 font-semibold text-ink-600 tabular-nums">
          {total.toLocaleString("en-US")} {total === 1 ? "account" : "accounts"}
        </span>
      }
    >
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

      <div className="mb-4 flex flex-col gap-3">
        <FilterTabs
          label="Filter users by role"
          active={role}
          href={(value) => hrefFor({ role: value, page: 1 })}
          items={ROLES.map((item) => ({ value: item.value, label: item.label }))}
        />
        <ListToolbar
          action={PATH}
          query={query}
          params={{ role: role || undefined, status: status || undefined }}
          placeholder="Search name or email"
          count={{ shown: users.length, total }}
          clearHref={hrefFor({ q: "", page: 1 })}
        >
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((item) => {
              const active = status === item.value;
              return (
                <a
                  key={item.value || "any"}
                  href={hrefFor({ status: item.value, page: 1 })}
                  aria-current={active ? "true" : undefined}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink-600 hover:border-ink-300 hover:text-ink"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </ListToolbar>
      </div>

      <DataTable<UserRow>
        caption="User accounts"
        rows={users}
        zebra
        rowKey={(u) => u.id}
        empty={{
          title: query || role || status ? "No account matches this filter" : "No accounts yet",
          description: query || role || status ? "Clear the search or pick another role." : "Create the first account above.",
        }}
        columns={[
          { key: "name", header: "Name", cell: (u) => <span className="font-medium text-ink">{u.firstName} {u.lastName}<span className="block text-xs font-normal text-muted">{u.email}</span></span> },
          { key: "role", header: "Role", cell: (u) => <Badge variant="neutral">{u.roleKey.replace(/_/g, " ")}</Badge> },
          { key: "division", header: "Division", hideOnMobile: true, cell: (u) => u.divisionName ?? "—" },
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

      <PaginationLinks page={page} pageCount={pages} total={total} pageSize={PAGE_SIZE} href={(next) => hrefFor({ page: next })} />
    </PortalPage>
  );
}
