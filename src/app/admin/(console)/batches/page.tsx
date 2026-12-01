import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";
import type { AdminCourse, Person } from "@/lib/client/admin-types";

type Batch = {
  id: string; name: string; code: string; status: string; capacity: number; startDate: string;
  course: { id: string; title: string; code: string };
  division: { code: string; name: string };
  mentors: { mentor: Person }[];
  _count: { enrollments: number; sessions: number };
};

export default async function BatchesPage() {
  await requireAdminPage("/admin/batches");
  const [batchList, courseList, mentorList] = await Promise.all([
    load<Batch[]>("/api/batches"),
    load<AdminCourse[]>("/api/courses"),
    load<Person[]>("/api/admin/users", { roleKey: "MENTOR", pageSize: 100 }),
  ]);
  if (!batchList.ok) return <PageLoadError title="Batches" error={batchList.error} />;
  if (!courseList.ok) return <PageLoadError title="Batches" error={courseList.error} />;
  if (!mentorList.ok) return <PageLoadError title="Batches" error={mentorList.error} />;
  const batches = batchList.data;
  const courses = courseList.data;
  const mentors = mentorList.data;
  return (
    <PortalPage title="Batches" description="Cohorts, mentor assignment and student placement.">
      <Card className="mb-6">
        <CardBody>
          <details>
            <summary className="cursor-pointer font-semibold text-ink">Create a batch</summary>
            <div className="mt-4">
              <JsonForm
                path="/api/batches" submitLabel="Create batch"
                fields={[
                  { name: "courseId", label: "Course", type: "select", required: true, options: courses.map((c) => ({ value: c.id, label: `${c.code} — ${c.title}` })) },
                  { name: "name", label: "Batch name", required: true },
                  { name: "code", label: "Unique code (e.g. NAT-2027-A)", required: true },
                  { name: "capacity", label: "Capacity", type: "number", defaultValue: 30 },
                  { name: "startDate", label: "Starts", type: "datetime", required: true },
                  { name: "endDate", label: "Ends", type: "datetime" },
                ]}
              />
            </div>
          </details>
        </CardBody>
      </Card>
      <DataTable<Batch>
        caption="Batches"
        rows={batches}
        rowKey={(b) => b.id}
        empty={{ title: "No batches yet" }}
        columns={[
          { key: "name", header: "Batch", cell: (b) => <span className="font-medium text-ink">{b.name}<span className="block text-xs font-normal text-muted">{b.code} · {b.division.code}</span></span> },
          { key: "course", header: "Course", cell: (b) => b.course.code },
          { key: "start", header: "Starts", cell: (b) => formatDate(b.startDate) },
          { key: "students", header: "Students", cell: (b) => `${b._count.enrollments} / ${b.capacity}` },
          { key: "status", header: "Status", cell: (b) => <Badge variant={b.status === "ACTIVE" ? "green" : "neutral"}>{b.status}</Badge> },
          {
            key: "manage", header: "Manage", cell: (b) => (
              <span className="flex flex-col gap-2">
                <span className="text-xs text-muted">{b.mentors.map((m) => `${m.mentor.firstName} ${m.mentor.lastName}`).join(", ") || "No mentors"}</span>
                <span className="flex flex-wrap gap-2">
                  {b.status === "PLANNED" && <ActionButton path={`/api/batches/${b.id}`} method="PATCH" body={{ status: "ACTIVE" }} label="Activate" size="sm" />}
                  {b.status === "ACTIVE" && <ActionButton path={`/api/batches/${b.id}`} method="PATCH" body={{ status: "COMPLETED" }} label="Complete" size="sm" variant="outline" />}
                </span>
                <details>
                  <summary className="cursor-pointer text-xs text-muted">Assign mentor / students</summary>
                  <div className="mt-2 flex min-w-72 flex-col gap-4">
                    <JsonForm
                      path={`/api/batches/${b.id}/mentors`} submitLabel="Assign mentor"
                      fields={[
                        { name: "mentorId", label: "Mentor", type: "select", required: true, options: mentors.map((m) => ({ value: m.id, label: `${m.firstName} ${m.lastName}` })) },
                        { name: "role", label: "Role", type: "select", options: [{ value: "LEAD", label: "Lead" }, { value: "ASSISTANT", label: "Assistant" }] },
                      ]}
                    />
                    <JsonForm
                      path={`/api/batches/${b.id}/assign-students`} submitLabel="Place enrollments"
                      fields={[{ name: "enrollmentIds", label: "Enrollment IDs (one per line)", type: "list", required: true, help: "Enrollments must belong to this batch's course." }]}
                    />
                  </div>
                </details>
              </span>
            ),
          },
        ]}
      />
    </PortalPage>
  );
}
