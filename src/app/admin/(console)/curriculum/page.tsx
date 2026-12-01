import Link from "next/link";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { ActionButton } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import type { AdminCourse } from "@/lib/client/admin-types";

export default async function CurriculumPage() {
  await requireAdminPage("/admin/curriculum");
  const loaded = await load<AdminCourse[]>("/api/courses", { status: "PENDING_APPROVAL" });
  if (!loaded.ok) return <PageLoadError title="Curriculum" error={loaded.error} />;
  const courses = loaded.data;
  return (
    <PortalPage title="Curriculum Approval" description="Submitted course drafts waiting for an academic decision.">
      <DataTable<AdminCourse>
        caption="Courses awaiting approval"
        rows={courses}
        rowKey={(c) => c.id}
        empty={{ title: "Nothing awaiting approval", description: "Submitted drafts will appear here." }}
        columns={[
          { key: "course", header: "Course", cell: (c) => <Link href={`/admin/courses/${c.id}`} className="font-medium text-ink hover:text-red">{c.code} — {c.title}</Link> },
          { key: "division", header: "Division", cell: (c) => c.division.name },
          { key: "modules", header: "Modules", cell: (c) => c._count?.modules ?? 0 },
          {
            key: "actions", header: "Decision", cell: (c) => (
              <span className="flex gap-2">
                <ActionButton path={`/api/courses/${c.id}/approve`} label="Approve" size="sm" confirm="Approve this curriculum? It can then be published." />
                <ActionButton path={`/api/courses/${c.id}/reject`} body={{ note: "Returned for revision by curriculum review." }} label="Return for revision" size="sm" variant="outline" />
              </span>
            ),
          },
        ]}
      />
    </PortalPage>
  );
}
