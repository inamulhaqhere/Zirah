import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, Badge } from "@/components/ui";
import { PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";

type RoleRow = { id: string; key: string; name: string; description: string | null; permissions?: unknown; userCount?: number; isSystem?: boolean };

function permissionKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (typeof item === "string") return item;
    if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      const nested = record.permission as Record<string, unknown> | undefined;
      return String(nested?.key ?? record.key ?? "");
    }
    return "";
  }).filter(Boolean);
}

export default async function RolesPage() {
  await requireAdminPage("/admin/roles");
  const loaded = await load<RoleRow[]>("/api/admin/roles");
  if (!loaded.ok) return <PageLoadError title="Roles & Permissions" error={loaded.error} />;
  const roles = loaded.data;
  return (
    <PortalPage title="Roles & Permissions" description="System roles are fixed; extra per-user permissions are granted from the user directory and always audited.">
      <div className="grid gap-6 lg:grid-cols-2">
        {roles.map((role) => {
          const keys = permissionKeys(role.permissions);
          return (
            <Card key={role.id}>
              <CardBody>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-ink">{role.name}</h2>
                  <Badge variant="neutral">{role.key.replace(/_/g, " ")}</Badge>
                  {typeof role.userCount === "number" && <Badge variant="neutral">{role.userCount} users</Badge>}
                </div>
                {role.description && <p className="mt-2 text-sm text-muted">{role.description}</p>}
                <p className="mt-3 text-sm text-ink">{role.key === "SUPER_ADMIN" ? "Every permission (deny-by-default bypass for the super administrator)." : `${keys.length} permissions`}</p>
                {keys.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-muted">Show permission keys</summary>
                    <ul className="mt-2 grid gap-1 text-xs text-muted sm:grid-cols-2">
                      {keys.map((key) => <li key={key} className="rounded bg-mist px-2 py-1 font-mono">{key}</li>)}
                    </ul>
                  </details>
                )}
              </CardBody>
            </Card>
          );
        })}
      </div>
    </PortalPage>
  );
}
