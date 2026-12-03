import type { Metadata } from "next";
import { TriangleAlert } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Alerts" };

type Alert = {
  id: string; type: string; severity: string; status: string; createdAt: string;
  details: { message?: string } | null;
  student: { id: string; firstName: string; lastName: string; email: string };
  course: { id: string; title: string; code: string } | null;
};

const severityVariant = (severity: string) => (severity === "HIGH" ? "red" : severity === "MEDIUM" ? "amber" : "neutral") as "red" | "amber" | "neutral";

export default async function MentorAlertsPage() {
  const alerts = await apiGet<Alert[]>("/api/mentor/alerts");
  return (
    <PortalPage title="Alerts" description="Students whose progress or attendance needs attention.">
      <Card className="mb-6">
        <CardHeader title="Raise an alert" />
        <CardBody>
          <JsonForm
            path="/api/mentor/alerts"
            submitLabel="Raise alert"
            fields={[
              { name: "studentId", label: "Student ID", required: true, help: "Copy the ID from the student's page." },
              { name: "type", label: "Type", type: "select", required: true, options: [
                { value: "DECLINING_ATTENDANCE", label: "Declining attendance" },
                { value: "FALLING_GRADES", label: "Falling grades" },
                { value: "ASSIGNMENT_DELAYS", label: "Assignment delays" },
                { value: "INCOMPLETE_LABS", label: "Incomplete labs" },
                { value: "LOW_PARTICIPATION", label: "Low participation" },
              ] },
              { name: "severity", label: "Severity", type: "select", defaultValue: "MEDIUM", options: [{ value: "LOW", label: "Low" }, { value: "MEDIUM", label: "Medium" }, { value: "HIGH", label: "High" }] },
              { name: "message", label: "What did you notice?", type: "textarea", required: true },
            ]}
          />
        </CardBody>
      </Card>

      <DataTable<Alert>
        caption="Student alerts"
        rows={alerts}
        rowKey={(a) => a.id}
        empty={{ icon: TriangleAlert, title: "No alerts", art: "alerts", description: "Everything looks healthy." }}
        columns={[
          { key: "student", header: "Student", cell: (a) => <span className="font-medium text-ink">{a.student.firstName} {a.student.lastName}<span className="block text-xs font-normal text-muted">{a.course?.code ?? a.student.email}</span></span> },
          { key: "type", header: "Type", cell: (a) => a.type.replace(/_/g, " ").toLowerCase() },
          { key: "severity", header: "Severity", cell: (a) => <Badge variant={severityVariant(a.severity)}>{a.severity}</Badge> },
          { key: "raised", header: "Raised", hideOnMobile: true, cell: (a) => formatDate(a.createdAt) },
          { key: "status", header: "Status", cell: (a) => <StatusBadge status={a.status} /> },
          {
            key: "review", header: "Review",
            cell: (a) => (a.status === "OPEN" || a.status === "UNDER_REVIEW" ? (
              <span className="flex flex-wrap gap-2">
                <ActionButton path={`/api/mentor/alerts/${a.id}/review`} method="POST" body={{ action: "ACKNOWLEDGED" }} label="Acknowledge" size="sm" variant="outline" />
                <ActionButton path={`/api/mentor/alerts/${a.id}/review`} method="POST" body={{ action: "RESOLVED" }} label="Resolve" size="sm" />
              </span>
            ) : "—"),
          },
        ]}
      />
    </PortalPage>
  );
}
