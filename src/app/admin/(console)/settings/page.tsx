import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { Settings } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { JsonForm } from "@/components/portal/actions";
import { PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Settings" };

type Setting = {
  key: string; value: unknown; description: string; isDefault: boolean;
  updatedAt: string | null; updatedBy: { firstName: string; lastName: string } | null;
};

export default async function AdminSettingsPage() {
  await requireAdminPage("/admin/settings");
  const loaded = await load<Setting[]>("/api/admin/settings");
  if (!loaded.ok) return <PageLoadError title="Settings" error={loaded.error} />;
  const data = loaded.data;
  return (
    <PortalPage title="Settings" description="Platform-wide configuration. Changes are audit-logged.">
      {data.length === 0 ? (
        <Card><CardBody><p className="flex items-center gap-2 text-sm text-muted"><Settings className="size-4" aria-hidden /> No settings defined yet.</p></CardBody></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.map((setting) => (
            <Card key={setting.key}>
              <CardHeader
                title={setting.key.replace(/_/g, " ").toLowerCase()}
                description={setting.description}
                actions={<Badge variant={setting.isDefault ? "neutral" : "green"}>{setting.isDefault ? "Default" : "Custom"}</Badge>}
              />
              <CardBody className="flex flex-col gap-3">
                <pre className="max-h-48 overflow-auto rounded-lg bg-mist p-3 text-xs text-ink">{JSON.stringify(setting.value, null, 2)}</pre>
                <JsonForm
                  path={`/api/admin/settings/${setting.key}`}
                  method="PATCH"
                  submitLabel="Save value"
                  fields={[{ name: "value", label: "New value (JSON)", type: "json", defaultValue: JSON.stringify(setting.value, null, 2) }]}
                />
                <p className="text-xs text-muted">
                  {setting.updatedAt ? `Last changed ${formatDate(setting.updatedAt)}${setting.updatedBy ? ` by ${setting.updatedBy.firstName} ${setting.updatedBy.lastName}` : ""}` : "Never changed."}
                </p>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </PortalPage>
  );
}
