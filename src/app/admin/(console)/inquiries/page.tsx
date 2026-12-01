import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { Inbox } from "lucide-react";
import { PortalPage, Badge } from "@/components/ui";
import { DataTable, PageLoadError, StatusBadge } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { loadRaw } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Inquiries" };

type Inquiry = {
  id: string; name: string; email: string; phone: string | null; subject: string | null; message: string;
  status: string; divisionInterest: string | null; createdAt: string; note: string | null;
  handledBy: { firstName: string; lastName: string } | null;
};
type Page = { data: Inquiry[]; total: number; page: number; pageSize: number };

export default async function AdminInquiriesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdminPage("/admin/inquiries");
  const params = await searchParams;
  const query = new URLSearchParams({ pageSize: "50" });
  if (params.status) query.set("status", params.status);
  if (params.q) query.set("q", params.q);
  const loaded = await loadRaw<Page>(`/api/admin/inquiries?${query.toString()}`);
  if (!loaded.ok) return <PageLoadError title="Inquiries" error={loaded.error} />;
  const result = loaded.data;

  return (
    <PortalPage title="Inquiries" description="Messages from the public contact form. Move each one to in-progress or resolved.">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        {["", "NEW", "IN_PROGRESS", "RESOLVED"].map((status) => (
          <a
            key={status || "all"}
            href={status ? `/admin/inquiries?status=${status}` : "/admin/inquiries"}
            className={params.status === status || (!params.status && !status) ? "rounded-full bg-ink px-4 py-1.5 font-medium text-white" : "rounded-full border border-line px-4 py-1.5 text-ink hover:border-brand"}
          >
            {status ? status.replace(/_/g, " ").toLowerCase() : "All"}
          </a>
        ))}
        <span className="ml-auto text-xs text-muted">{result.total} total</span>
      </div>

      <DataTable<Inquiry>
        caption="Public inquiries"
        rows={result.data}
        rowKey={(i) => i.id}
        empty={{ icon: Inbox, title: "No inquiries", description: "New messages from the website appear here." }}
        columns={[
          {
            key: "person", header: "From",
            cell: (i) => (
              <span className="font-medium text-ink">
                {i.name}
                <span className="block text-xs font-normal text-muted">{i.email}{i.phone ? ` · ${i.phone}` : ""}</span>
              </span>
            ),
          },
          { key: "subject", header: "Subject", cell: (i) => i.subject ?? i.message.slice(0, 60) },
          { key: "division", header: "Division", hideOnMobile: true, cell: (i) => (i.divisionInterest ? <Badge variant="neutral">{i.divisionInterest}</Badge> : "—") },
          { key: "received", header: "Received", hideOnMobile: true, cell: (i) => formatDate(i.createdAt) },
          { key: "status", header: "Status", cell: (i) => <StatusBadge status={i.status} /> },
          {
            key: "update", header: "Update",
            cell: (i) => (
              <details className="min-w-64">
                <summary className="cursor-pointer text-sm font-medium text-brand">Handle</summary>
                <div className="mt-3">
                  <p className="mb-2 max-h-32 overflow-auto rounded-lg bg-mist p-2 text-xs text-ink">{i.message}</p>
                  <JsonForm
                    path={`/api/admin/inquiries/${i.id}`}
                    method="PATCH"
                    submitLabel="Save"
                    fields={[
                      { name: "status", label: "Status", type: "select", defaultValue: i.status, options: [
                        { value: "NEW", label: "New" },
                        { value: "IN_PROGRESS", label: "In progress" },
                        { value: "RESOLVED", label: "Resolved" },
                      ] },
                      { name: "note", label: "Internal note", type: "textarea", defaultValue: i.note ?? "" },
                    ]}
                  />
                </div>
              </details>
            ),
          },
        ]}
      />
    </PortalPage>
  );
}
