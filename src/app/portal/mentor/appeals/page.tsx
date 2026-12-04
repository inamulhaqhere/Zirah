import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { PortalPage, Badge, FilterTabs } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatDateTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Appeals" };

type Appeal = {
  id: string; status: string; reason: string; requestedStatus: string; currentStatus: string;
  createdAt: string; reviewedAt: string | null; reviewerNote: string | null;
  student: { id: string; firstName: string; lastName: string; email: string };
  session: { id: string; title: string; startsAt: string };
  course: { id: string; title: string; code: string } | null;
};

export default async function MentorAppealsPage({ searchParams }: { searchParams?: Promise<{ status?: string }> }) {
  const params = (await searchParams) ?? {};
  const appeals = await apiGet<Appeal[]>("/api/mentor/appeals");
  const pending = appeals.filter((a) => a.status === "PENDING");
  const status = params.status ?? "";
  const filtered = status ? appeals.filter((a) => a.status === status) : appeals;
  const openAppeals = appeals.filter((a) => a.status === "PENDING");

  return (
    <PortalPage
      title="Attendance appeals"
      description={pending.length > 0 ? `${pending.length} ${pending.length === 1 ? "appeal needs" : "appeals need"} a decision. Approving one updates the record and notifies the student.` : "Students asking for a wrong attendance mark to be corrected."}
      meta={
        <>
          <span className="rounded-full bg-ink-100 px-2 py-0.5 font-semibold text-ink-600 tabular-nums">{appeals.length} total</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 tabular-nums">{pending.length} pending</span>
        </>
      }
    >
      <div className="mb-4">
        <FilterTabs
          label="Filter appeals by status"
          active={status}
          href={(value) => (value ? `/portal/mentor/appeals?status=${value}` : "/portal/mentor/appeals")}
          items={[
            { value: "", label: "All", count: appeals.length },
            { value: "PENDING", label: "Pending", count: pending.length },
            { value: "APPROVED", label: "Approved", count: appeals.filter((a) => a.status === "APPROVED").length },
            { value: "REJECTED", label: "Rejected", count: appeals.filter((a) => a.status === "REJECTED").length },
          ]}
        />
      </div>
      <DataTable<Appeal>
        caption="Attendance appeals"
        rows={filtered}
        rowKey={(a) => a.id}
        zebra
        empty={{
          icon: CalendarCheck,
          title: appeals.length === 0 ? "No appeals" : "No appeals with this status",
          description: appeals.length === 0 ? "Nothing to review. Every attendance mark stands." : "Switch back to All to see every appeal.",
        }}
        columns={[
          {
            key: "student", header: "Student",
            cell: (a) => (
              <span className="flex flex-col">
                <span className="font-medium text-ink">{a.student.firstName} {a.student.lastName}</span>
                <span className="text-xs text-muted">{a.student.email}</span>
              </span>
            ),
          },
          {
            key: "class", header: "Class",
            cell: (a) => (
              <span className="flex flex-col">
                <span>{a.session.title}</span>
                <span className="text-xs text-muted">{a.course?.code ?? "—"} · {formatDateTime(a.session.startsAt)}</span>
              </span>
            ),
          },
          {
            key: "change", header: "Change",
            cell: (a) => <span className="flex items-center gap-2 whitespace-nowrap"><StatusBadge status={a.currentStatus} /><span aria-hidden>→</span><StatusBadge status={a.requestedStatus} /></span>,
          },
          { key: "reason", header: "Reason", hideOnMobile: true, cell: (a) => <span className="line-clamp-2 max-w-xs text-sm text-muted">{a.reason}</span> },
          { key: "sent", header: "Sent", hideOnMobile: true, cell: (a) => formatDateTime(a.createdAt) },
          { key: "id", header: "ID", hideOnMobile: true, cell: (a) => <code className="text-xs text-muted">{a.id}</code> },
          {
            key: "status", header: "Status",
            cell: (a) => a.status === "PENDING" ? <Badge variant="amber">Pending</Badge> : <StatusBadge status={a.status} />,
          },
          {
            key: "decision", header: "Decision",
            cell: (a) => (a.status === "PENDING" ? (
              <span className="flex flex-wrap gap-2">
                <ActionButton path={`/api/mentor/appeals/${a.id}/review`} method="POST" body={{ decision: "APPROVED" }} label="Approve" confirm={`Mark this class ${a.requestedStatus.toLowerCase()}? The attendance record is updated immediately.`} />
                <ActionButton path={`/api/mentor/appeals/${a.id}/review`} method="POST" body={{ decision: "REJECTED" }} label="Reject" variant="secondary" confirm="Reject this appeal? The student is notified and the mark stays." />
              </span>
            ) : a.reviewerNote ?? "—"),
          },
        ]}
      />

      <div className="mt-6 rounded-card border border-line bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">Review with a note</h2>
        <p className="mt-1 mb-4 text-sm text-muted">Use this when the student should see why the decision went one way. Only pending appeals are listed.</p>
        <JsonForm
          path="/api/mentor/appeals/review"
          submitLabel="Save decision with note"
          fields={[
            { name: "appealId", label: "Appeal", type: "select", required: true, options: openAppeals.map((a) => ({
              value: a.id,
              label: `${a.student.firstName} ${a.student.lastName} · ${a.session.title}`,
            })), help: openAppeals.length === 0 ? "No pending appeals to review." : "Only pending appeals are listed." },
            { name: "decision", label: "Decision", type: "select", required: true, options: [{ value: "APPROVED", label: "Approve" }, { value: "REJECTED", label: "Reject" }] },
            { name: "note", label: "Note for the student", type: "textarea", help: "Appears in the student's appeals list." },
          ]}
        />
      </div>
    </PortalPage>
  );
}
