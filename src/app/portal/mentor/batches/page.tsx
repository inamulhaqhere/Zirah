import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { PortalPage } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { apiGet } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Batches" };

type Batch = {
  id: string; name: string; code: string; status: string; capacity: number; startDate: string; endDate: string | null;
  course: { id: string; title: string; code: string };
  division: { code: string; name: string };
  _count: { enrollments: number; sessions: number };
};

export default async function MentorBatchesPage() {
  const batches = await apiGet<Batch[]>("/api/mentor/batches");
  return (
    <PortalPage title="Batches" description="The cohorts you teach, their timeline and size.">
      <DataTable<Batch>
        caption="My batches"
        rows={batches}
        rowKey={(b) => b.id}
        empty={{ icon: Layers, title: "No batches", description: "You will see a batch here once a manager assigns you." }}
        columns={[
          { key: "name", header: "Batch", cell: (b) => <span className="font-medium text-ink">{b.name}<span className="block text-xs font-normal text-muted">{b.code} · {b.division.code}</span></span> },
          { key: "course", header: "Course", cell: (b) => `${b.course.code} — ${b.course.title}` },
          { key: "start", header: "Starts", cell: (b) => formatDate(b.startDate) },
          { key: "end", header: "Ends", hideOnMobile: true, cell: (b) => (b.endDate ? formatDate(b.endDate) : "—") },
          { key: "students", header: "Students", cell: (b) => `${b._count.enrollments} / ${b.capacity}` },
          { key: "sessions", header: "Sessions", hideOnMobile: true, cell: (b) => b._count.sessions },
          { key: "status", header: "Status", cell: (b) => <StatusBadge status={b.status} /> },
        ]}
      />
    </PortalPage>
  );
}
