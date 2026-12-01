import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardHeader, CardBody, Badge } from "@/components/ui";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { CourseCoverUploader } from "@/components/portal/course-cover";
import { apiGet } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";
import type { Person } from "@/lib/client/admin-types";

type Lesson = { id: string; title: string; type: string; order: number; isPublished: boolean };
type Module = { id: string; title: string; description: string | null; order: number; lessons: Lesson[] };
type Assignment = { id: string; title: string; dueAt: string; maxScore: string };
type Quiz = { id: string; title: string; passingScore: string; maxAttempts: number };
type Lab = { id: string; title: string; deliveryType: string; order: number };
type Milestone = { id: string; title: string; order: number };
type Detail = {
  id: string; code: string; title: string; status: string; rejectionNote: string | null;
  thumbnailUrl: string | null;
  division: { id: string; code: string; name: string };
  modules: Module[]; assignments: Assignment[]; quizzes: Quiz[]; labs: Lab[]; milestones: Milestone[];
  batches: { id: string; name: string; code: string; mentors: { mentor: Person }[] }[];
};

function Section({ title, children, form }: { title: string; children: React.ReactNode; form: React.ReactNode }) {
  return (
    <Card>
      <CardHeader as="h2" title={title} />
      <CardBody>
        {children}
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-ink">Add</summary>
          <div className="mt-3">{form}</div>
        </details>
      </CardBody>
    </Card>
  );
}

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("/admin/courses");
  const { id } = await params;
  const course = await apiGet<Detail | null>(`/api/courses/${id}`).catch(() => null);
  if (!course) notFound();
  const c = course;
  return (
    <PortalPage
      title={`${c.code} — ${c.title}`}
      description={`${c.division.name} · ${c.status.replace(/_/g, " ")}`}
      breadcrumbs={[{ label: "Courses", href: "/admin/courses" }, { label: c.code }]}
      actions={
        <span className="flex flex-wrap gap-2">
          {["DRAFT", "REJECTED"].includes(c.status) && <ActionButton path={`/api/courses/${c.id}/submit`} label="Submit for approval" size="sm" />}
          {c.status === "PENDING_APPROVAL" && <ActionButton path={`/api/courses/${c.id}/approve`} label="Approve" size="sm" />}
          {["APPROVED"].includes(c.status) && <ActionButton path={`/api/courses/${c.id}/publish`} label="Publish" size="sm" confirm="Publishing makes the course visible on the public website and open for enrollment." />}
          {c.status === "PUBLISHED" && <ActionButton path={`/api/courses/${c.id}/archive`} label="Archive" size="sm" variant="outline" confirm="Archiving removes the course from the public catalogue." />}
        </span>
      }
    >
      {c.rejectionNote && <p className="mb-4 rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Review note: {c.rejectionNote}</p>}
      <Card className="mb-6">
        <CardHeader as="h2" title="Cover image" description="Upload from your own files. Shown on the catalogue and the public course page." />
        <CardBody>
          <CourseCoverUploader courseId={c.id} title={c.title} initialUrl={c.thumbnailUrl} />
        </CardBody>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title={`Modules & lessons (${c.modules.length})`}
          form={
            <JsonForm
              path={`/api/courses/${c.id}/modules`} submitLabel="Add module"
              fields={[
                { name: "title", label: "Module title", required: true },
                { name: "order", label: "Order", type: "number", required: true, defaultValue: c.modules.length },
                { name: "description", label: "Description", type: "textarea" },
              ]}
            />
          }
        >
          <ul className="flex flex-col gap-3">
            {c.modules.map((m) => (
              <li key={m.id} className="rounded-card border border-line p-3">
                <p className="font-medium text-ink">{m.order}. {m.title}</p>
                <ul className="mt-2 flex flex-col gap-1 text-sm text-muted">
                  {m.lessons.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2">
                      <span>{l.order}. {l.title}</span>
                      <span className="flex items-center gap-2">
                        <Badge variant="neutral">{l.type}</Badge>
                        {!l.isPublished && <Badge variant="amber">hidden</Badge>}
                        <ActionButton path={`/api/courses/lessons/${l.id}`} method="PATCH" body={{ isPublished: !l.isPublished }} label={l.isPublished ? "Unpublish" : "Publish"} size="sm" variant="ghost" />
                      </span>
                    </li>
                  ))}
                </ul>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-muted">Add lesson</summary>
                  <JsonForm
                    path={`/api/courses/modules/${m.id}/lessons`} submitLabel="Add lesson"
                    fields={[
                      { name: "title", label: "Lesson title", required: true },
                      { name: "order", label: "Order", type: "number", required: true, defaultValue: m.lessons.length },
                      { name: "type", label: "Type", type: "select", options: ["READING", "VIDEO", "LIVE", "LAB", "QUIZ"].map((t) => ({ value: t, label: t })) },
                      { name: "contentUrl", label: "Content URL (https)" },
                      { name: "durationMinutes", label: "Duration (minutes)", type: "number" },
                      { name: "isPublished", label: "Visible to students", type: "checkbox", defaultValue: true },
                    ]}
                  />
                </details>
              </li>
            ))}
            {c.modules.length === 0 && <li className="text-sm text-muted">No modules yet.</li>}
          </ul>
        </Section>

        <Section
          title={`Assignments (${c.assignments.length})`}
          form={
            <JsonForm
              path={`/api/courses/${c.id}/assignments`} submitLabel="Add assignment"
              fields={[
                { name: "title", label: "Title", required: true },
                { name: "type", label: "Submission type", type: "select", options: ["FILE", "TEXT", "URL"].map((t) => ({ value: t, label: t })) },
                { name: "maxScore", label: "Maximum score", type: "number", required: true, defaultValue: 100 },
                { name: "dueAt", label: "Due at", type: "datetime", required: true },
                { name: "description", label: "Instructions", type: "textarea", required: true },
                { name: "allowLate", label: "Allow late submissions", type: "checkbox", defaultValue: true },
                { name: "latePenaltyPct", label: "Late penalty (%)", type: "number", defaultValue: 0 },
              ]}
            />
          }
        >
          <ul className="flex flex-col gap-2 text-sm">
            {c.assignments.map((a) => <li key={a.id} className="flex justify-between gap-2 border-b border-line pb-2"><span>{a.title}</span><span className="text-muted">due {formatDate(a.dueAt)} · {a.maxScore} pts</span></li>)}
            {c.assignments.length === 0 && <li className="text-muted">None yet.</li>}
          </ul>
        </Section>

        <Section
          title={`Quizzes (${c.quizzes.length})`}
          form={
            <JsonForm
              path={`/api/courses/${c.id}/quizzes`} submitLabel="Add quiz"
              fields={[
                { name: "title", label: "Title", required: true },
                { name: "passingScore", label: "Passing score (%)", type: "number", defaultValue: 60 },
                { name: "maxAttempts", label: "Maximum attempts", type: "number", defaultValue: 2 },
                { name: "timeLimitMinutes", label: "Time limit (minutes)", type: "number" },
                {
                  name: "questions", label: "Questions (JSON)", type: "json", required: true,
                  help: 'Array of {"id":"q1","type":"MCQ"|"TRUE_FALSE"|"SHORT","prompt":"…","options":["A","B"],"points":1,"correctAnswer":"A"}. SHORT questions are graded by a mentor.',
                  defaultValue: '[{"id":"q1","type":"MCQ","prompt":"Question?","options":["Option A","Option B"],"points":1,"correctAnswer":"Option A"}]',
                },
              ]}
            />
          }
        >
          <ul className="flex flex-col gap-2 text-sm">
            {c.quizzes.map((q) => <li key={q.id} className="flex justify-between gap-2 border-b border-line pb-2"><span>{q.title}</span><span className="text-muted">pass {q.passingScore}% · {q.maxAttempts} attempts</span></li>)}
            {c.quizzes.length === 0 && <li className="text-muted">None yet.</li>}
          </ul>
        </Section>

        <Section
          title={`Labs (${c.labs.length})`}
          form={
            <JsonForm
              path={`/api/courses/${c.id}/labs`} submitLabel="Add lab"
              fields={[
                { name: "title", label: "Title", required: true },
                { name: "deliveryType", label: "Delivery", type: "select", options: [{ value: "DOWNLOADABLE", label: "Downloadable brief" }, { value: "BROWSER", label: "External browser lab (URL)" }] },
                { name: "order", label: "Order", type: "number", defaultValue: c.labs.length },
                { name: "estimatedMinutes", label: "Estimated minutes", type: "number" },
                { name: "description", label: "Instructions", type: "textarea", required: true },
                { name: "externalUrl", label: "External lab URL (optional; never an embedded third-party runtime)" },
                { name: "objectives", label: "Objectives (one per line)", type: "list" },
              ]}
            />
          }
        >
          <ul className="flex flex-col gap-2 text-sm">
            {c.labs.map((l) => <li key={l.id} className="flex justify-between gap-2 border-b border-line pb-2"><span>{l.order}. {l.title}</span><span className="text-muted">{l.deliveryType}</span></li>)}
            {c.labs.length === 0 && <li className="text-muted">None yet.</li>}
          </ul>
        </Section>

        <Section
          title={`Milestones (${c.milestones.length})`}
          form={
            <JsonForm
              path={`/api/courses/${c.id}/milestones`} submitLabel="Add milestone"
              fields={[
                { name: "title", label: "Title", required: true },
                { name: "order", label: "Order", type: "number", required: true, defaultValue: c.milestones.length },
                { name: "description", label: "Description", type: "textarea" },
              ]}
            />
          }
        >
          <ul className="flex flex-col gap-2 text-sm">
            {c.milestones.map((m) => <li key={m.id} className="border-b border-line pb-2">{m.order}. {m.title}</li>)}
            {c.milestones.length === 0 && <li className="text-muted">None yet.</li>}
          </ul>
        </Section>

        <Card>
          <CardHeader as="h2" title={`Batches (${c.batches.length})`} description="Mentors are assigned per batch." />
          <CardBody>
            <ul className="flex flex-col gap-2 text-sm">
              {c.batches.map((b) => (
                <li key={b.id} className="rounded-card border border-line p-3">
                  <span className="font-medium text-ink">{b.name}</span> <span className="text-muted">({b.code})</span>
                  <p className="mt-1 text-muted">{b.mentors.map((m) => `${m.mentor.firstName} ${m.mentor.lastName}`).join(", ") || "No mentor assigned"}</p>
                </li>
              ))}
              {c.batches.length === 0 && <li className="text-muted">Create batches from the Batches page.</li>}
            </ul>
          </CardBody>
        </Card>
      </div>
    </PortalPage>
  );
}
