import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge, FigureStrip } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { GradingQueue } from "@/components/portal/mentor/grading-queue";
import { apiGet } from "@/lib/client/server";
import { formatDate, formatScore } from "@/lib/client/format";

export const metadata: Metadata = { title: "Grading" };

type Person = { id: string; firstName: string; lastName: string };
type Submission = {
  id: string; submittedAt: string; gradedAt: string | null; score: string | null;
  assignment: { id: string; title: string; maxScore: number; course: { code: string; title: string } };
  student: Person;
  fileAsset: { id: string; fileName: string } | null;
};
type Lab = { id: string; status: string; lab: { id: string; title: string; course: { code: string } }; student: Person };
type Attempt = { id: string; score: string | null; quiz: { id: string; title: string; passingScore: number }; student: Person };
type Grading = { submissions: Submission[]; labs: Lab[]; attempts: Attempt[] };

export default async function MentorGradingPage() {
  const data = await apiGet<Grading>("/api/mentor/grading");
  return (
    <PortalPage title="Grading" stickyHeader description="Assignment submissions, lab reviews and quiz attempts waiting on you.">
      <FigureStrip
        className="mb-7"
        items={[
          { label: "Submissions", value: String(data.submissions.length), note: data.submissions.length === 0 ? "queue clear" : "oldest first" },
          { label: "Labs", value: String(data.labs.length), note: data.labs.length === 0 ? "nothing waiting" : "hands-on reviews" },
          { label: "Quiz attempts", value: String(data.attempts.length), note: data.attempts.length === 0 ? "nothing waiting" : "need a score" },
          {
            label: "Total queue",
            value: String(data.submissions.length + data.labs.length + data.attempts.length),
            note: "items to clear",
            attention: data.submissions.length + data.labs.length + data.attempts.length > 0,
          },
        ]}
      />
      <GradingQueue submissions={data.submissions} />
      <Card className="mb-6">
        <CardHeader title="Assignment submissions" description={`${data.submissions.length} submission(s), oldest first.`} />
        <CardBody>
          <DataTable<Submission>
            caption="Assignment submissions"
            rows={data.submissions}
            rowKey={(s) => s.id}
            empty={{ icon: ClipboardCheck, title: "Nothing to grade", art: "grading" }}
            columns={[
              { key: "student", header: "Student", cell: (s) => <span className="font-medium text-ink">{s.student.firstName} {s.student.lastName}<span className="block text-xs font-normal text-muted">{s.assignment.course.code}</span></span> },
              { key: "assignment", header: "Assignment", cell: (s) => s.assignment.title },
              { key: "submitted", header: "Submitted", cell: (s) => formatDate(s.submittedAt) },
              { key: "score", header: "Score", cell: (s) => (s.score ? formatScore(s.score, s.assignment.maxScore) : <Badge variant="amber">Pending</Badge>) },
              { key: "grade", header: "Grade", cell: (s) => (s.gradedAt ? "—" : (
                <details className="min-w-56">
                  <summary className="cursor-pointer text-sm font-medium text-brand">Enter score</summary>
                  <div className="mt-3">
                    <JsonForm
                      path={`/api/mentor/submissions/${s.id}/grade`}
                      submitLabel="Save grade"
                      fields={[
                        { name: "score", label: `Score (out of ${s.assignment.maxScore})`, type: "number", required: true },
                        { name: "feedback", label: "Feedback", type: "textarea" },
                      ]}
                    />
                  </div>
                </details>
              )) },
            ]}
          />
        </CardBody>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Lab reviews" description="Hands-on labs submitted for review." />
        <CardBody>
          <DataTable<Lab>
            caption="Lab reviews"
            rows={data.labs}
            rowKey={(l) => l.id}
            empty={{ title: "No labs waiting", art: "labs" }}
            columns={[
              { key: "student", header: "Student", cell: (l) => `${l.student.firstName} ${l.student.lastName}` },
              { key: "lab", header: "Lab", cell: (l) => `${l.lab.course.code} · ${l.lab.title}` },
              { key: "status", header: "Status", cell: (l) => <StatusBadge status={l.status} /> },
              { key: "review", header: "Review", cell: (l) => (
                <details className="min-w-56">
                  <summary className="cursor-pointer text-sm font-medium text-brand">Review</summary>
                  <div className="mt-3">
                    <JsonForm
                      path={`/api/mentor/labs/${l.id}/review`}
                      submitLabel="Submit review"
                      fields={[
                        { name: "decision", label: "Decision", type: "select", required: true, options: [{ value: "COMPLETED", label: "Approve completion" }, { value: "RETURNED", label: "Send back" }] },
                        { name: "evaluationNotes", label: "Review notes", type: "textarea", required: true },
                      ]}
                    />
                  </div>
                </details>
              ) },
            ]}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Quiz attempts" description="Submitted attempts that still need a score." />
        <CardBody>
          <DataTable<Attempt>
            caption="Quiz attempts"
            rows={data.attempts}
            rowKey={(a) => a.id}
            empty={{ title: "No attempts waiting", art: "grading" }}
            columns={[
              { key: "student", header: "Student", cell: (a) => `${a.student.firstName} ${a.student.lastName}` },
              { key: "quiz", header: "Quiz", cell: (a) => a.quiz.title },
              { key: "pass", header: "Pass mark", cell: (a) => `${a.quiz.passingScore}%` },
              { key: "grade", header: "Grade", cell: (a) => (
                <details className="min-w-56">
                  <summary className="cursor-pointer text-sm font-medium text-brand">Enter score</summary>
                  <div className="mt-3">
                    <JsonForm
                      path={`/api/mentor/attempts/${a.id}/grade`}
                      submitLabel="Save score"
                      fields={[{ name: "score", label: "Score (%)", type: "number", required: true }]}
                    />
                  </div>
                </details>
              ) },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}
