import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardHeader, CardBody, Badge } from "@/components/ui";
import { JsonForm } from "@/components/portal/actions";
import { PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";

type Division = {
  id: string; code: string; name: string; description: string | null; languageRequirement: string | null;
  isActive: boolean; userCount: number; courseCount: number; batchCount: number;
};

export default async function DivisionsPage() {
  await requireAdminPage("/admin/divisions");
  const loaded = await load<Division[]>("/api/admin/divisions");
  if (!loaded.ok) return <PageLoadError title="Divisions" error={loaded.error} />;
  const divisions = loaded.data;
  return (
    <PortalPage title="Divisions" description="National and International operations. Division scope is enforced by the backend on every record.">
      <div className="grid gap-6 lg:grid-cols-2">
        {divisions.map((division) => (
          <Card key={division.id}>
            <CardHeader
              as="h2"
              title={`${division.name} (${division.code})`}
              description={`${division.userCount} users · ${division.courseCount} courses · ${division.batchCount} batches`}
            />
            <CardBody>
              <div className="mb-4 flex gap-2">
                <Badge variant={division.isActive ? "green" : "neutral"}>{division.isActive ? "Active" : "Inactive"}</Badge>
                {division.languageRequirement && <Badge variant="neutral">{division.languageRequirement}</Badge>}
              </div>
              <JsonForm
                path={`/api/admin/divisions/${division.code}`}
                method="PATCH"
                submitLabel="Save division"
                fields={[
                  { name: "name", label: "Display name", required: true, defaultValue: division.name },
                  { name: "description", label: "Description", type: "textarea", defaultValue: division.description ?? "" },
                  { name: "languageRequirement", label: "Language requirement", defaultValue: division.languageRequirement ?? "" },
                  { name: "isActive", label: "Division is active (only a Super Admin can deactivate)", type: "checkbox", defaultValue: division.isActive },
                ]}
              />
            </CardBody>
          </Card>
        ))}
      </div>
    </PortalPage>
  );
}
