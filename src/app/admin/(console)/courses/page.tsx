import Link from "next/link";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, Badge, ButtonLink } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { AdminCourse, LEVELS } from "@/lib/client/admin-types";

export default async function CoursesPage() {
  await requireAdminPage("/admin/courses");
  const [courseList, divisionList] = await Promise.all([
    load<AdminCourse[]>("/api/courses"),
    load<{ id: string; name: string }[]>("/api/admin/divisions"),
  ]);
  if (!courseList.ok) return <PageLoadError title="Courses" error={courseList.error} />;
  if (!divisionList.ok) return <PageLoadError title="Courses" error={divisionList.error} />;
  const courses = courseList.data;
  const divisions = divisionList.data;
  return (
    <PortalPage title="Courses" description="Course catalogue within your division scope. Draft → approval → publication is enforced by the API.">
      <Card className="mb-6">
        <CardBody>
          <details>
            <summary className="cursor-pointer font-semibold text-ink">Create a course draft</summary>
            <div className="mt-4">
              <JsonForm
                path="/api/courses"
                submitLabel="Create draft"
                fields={[
                  { name: "code", label: "Code (e.g. NAT-101)", required: true },
                  { name: "slug", label: "URL slug (e.g. cybersecurity-foundations)", required: true },
                  { name: "title", label: "Title", required: true },
                  { name: "level", label: "Level", type: "select", required: true, options: LEVELS },
                  { name: "shortDescription", label: "Short description", type: "textarea", required: true },
                  { name: "description", label: "Full description", type: "textarea", required: true },
                  { name: "language", label: "Teaching language", required: true, defaultValue: "English" },
                  { name: "languageRequirement", label: "Language requirement for applicants" },
                  { name: "price", label: "Price (0 = free)", type: "number", defaultValue: 0, step: "0.01" },
                  { name: "currency", label: "Currency", defaultValue: "PKR", required: true },
                  { name: "durationWeeks", label: "Duration (weeks)", type: "number" },
                  { name: "divisionId", label: "Division", type: "select", required: true, options: divisions.map((d) => ({ value: d.id, label: d.name })) },
                  { name: "crossDivisionEligible", label: "Open to cross-division enrollment (with approval)", type: "checkbox" },
                  { name: "learningOutcomes", label: "Learning outcomes (one per line)", type: "list" },
                ]}
              />
            </div>
          </details>
        </CardBody>
      </Card>
      <DataTable<AdminCourse>
        caption="Courses"
        rows={courses}
        rowKey={(c) => c.id}
        columns={[
          { key: "title", header: "Course", cell: (c) => <Link href={`/admin/courses/${c.id}`} className="font-medium text-ink hover:text-red">{c.code} — {c.title}</Link> },
          { key: "division", header: "Division", cell: (c) => c.division.code },
          { key: "level", header: "Level", cell: (c) => c.level },
          { key: "status", header: "Status", cell: (c) => <Badge variant={c.status === "PUBLISHED" ? "green" : c.status === "PENDING_APPROVAL" ? "amber" : "neutral"}>{c.status.replace(/_/g, " ")}</Badge> },
          { key: "price", header: "Price", cell: (c) => Number(c.price) > 0 ? `${c.price} ${c.currency}` : "Free" },
          { key: "counts", header: "Enrollments", cell: (c) => c._count?.enrollments ?? 0 },
          { key: "open", header: "", cell: (c) => <ButtonLink href={`/admin/courses/${c.id}`} variant="secondary" size="sm">Manage</ButtonLink> },
        ]}
      />
    </PortalPage>
  );
}
