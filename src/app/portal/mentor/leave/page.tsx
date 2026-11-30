import type { Metadata } from "next";
import { PlaneTakeoff } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Leave" };

type Leave = {
  id: string; startDate: string; endDate: string; reason: string; status: string; reviewNote: string | null;
  mentor: { id: string; firstName: string; lastName: string };
};

export default async function MentorLeavePage() {
  const leaves = await apiGet<Leave[]>("/api/mentor/leave");
  return (
    <PortalPage title="Leave" description="Request time off and follow the status of each request.">
      <Card className="mb-6">
        <CardHeader title="Request leave" />
        <CardBody>
          <JsonForm
            path="/api/mentor/leave"
            submitLabel="Send request"
            fields={[
              { name: "startDate", label: "From", type: "datetime", required: true },
              { name: "endDate", label: "To", type: "datetime", required: true },
              { name: "reason", label: "Reason", type: "textarea", required: true },
            ]}
          />
        </CardBody>
      </Card>

      <DataTable<Leave>
        caption="Leave requests"
        rows={leaves}
        rowKey={(l) => l.id}
        empty={{ icon: PlaneTakeoff, title: "No leave requests", description: "Requests you submit appear here." }}
        columns={[
          { key: "dates", header: "Dates", cell: (l) => <span className="font-medium text-ink">{formatDate(l.startDate)}<span className="block text-xs font-normal text-muted">to {formatDate(l.endDate)}</span></span> },
          { key: "reason", header: "Reason", cell: (l) => <span className="line-clamp-2 max-w-72">{l.reason}</span> },
          { key: "status", header: "Status", cell: (l) => <StatusBadge status={l.status} /> },
          { key: "note", header: "Review note", hideOnMobile: true, cell: (l) => l.reviewNote ?? "—" },
        ]}
      />
    </PortalPage>
  );
}
