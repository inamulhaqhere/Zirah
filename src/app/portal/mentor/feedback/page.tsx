import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { DataTable } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Feedback" };

type Feedback = {
  id: string; category: string; message: string; createdAt: string;
  student: { id: string; firstName: string; lastName: string };
};

export default async function MentorFeedbackPage() {
  const rows = await apiGet<Feedback[]>("/api/mentor/feedback");
  return (
    <PortalPage title="Feedback" description="Notes you have shared with students about their progress.">
      <Card className="mb-6">
        <CardHeader title="Write feedback" description="The student and their academic manager both see this." />
        <CardBody>
          <JsonForm
            path="/api/mentor/feedback"
            submitLabel="Send feedback"
            fields={[
              { name: "studentId", label: "Student ID", required: true, help: "Shown on the student's page and in Students." },
              { name: "category", label: "Type", type: "select", defaultValue: "FEEDBACK", options: [
                { value: "FEEDBACK", label: "General feedback" },
                { value: "PRAISE", label: "Praise" },
                { value: "CONCERN", label: "Concern" },
                { value: "IMPROVEMENT", label: "Improvement" },
              ] },
              { name: "message", label: "Message", type: "textarea", required: true },
            ]}
          />
        </CardBody>
      </Card>

      <DataTable<Feedback>
        caption="Feedback given"
        rows={rows}
        rowKey={(f) => f.id}
        empty={{ icon: MessageSquare, title: "No feedback yet", description: "Feedback you write shows up here." }}
        columns={[
          { key: "student", header: "Student", cell: (f) => <span className="font-medium text-ink">{f.student.firstName} {f.student.lastName}</span> },
          { key: "category", header: "Type", cell: (f) => <Badge variant="neutral">{f.category}</Badge> },
          { key: "message", header: "Message", cell: (f) => <span className="line-clamp-2 max-w-96">{f.message}</span> },
          { key: "date", header: "Sent", cell: (f) => formatDate(f.createdAt) },
        ]}
      />
    </PortalPage>
  );
}
