import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { ScrollText } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, PaginationLinks } from "@/components/ui";
import { DataTable, ExportCsv, PageLoadError } from "@/components/portal";
import { loadRaw } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Audit log" };

type Entry = {
  id: string; action: string; entityType: string; entityId: string; createdAt: string; divisionId: string | null;
  actor: { id: string; firstName: string; lastName: string; email: string } | null;
  subject: { id: string; firstName: string; lastName: string } | null;
};
type Page = { data: Entry[]; total: number; page: number; pageSize: number };

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ q?: string; action?: string; entityType?: string; page?: string }> }) {
  await requireAdminPage("/admin/audit");
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.action) query.set("action", params.action);
  if (params.entityType) query.set("entityType", params.entityType);
  query.set("page", params.page ?? "1");
  query.set("pageSize", "50");
  const loaded = await loadRaw<Page>(`/api/admin/audit?${query.toString()}`);
  if (!loaded.ok) return <PageLoadError title="Audit log" error={loaded.error} />;
  const result = loaded.data;
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));

  const pageHref = (next: number) => {
    const search = new URLSearchParams(query);
    if (next === 1) search.delete("page");
    else search.set("page", String(next));
    search.delete("pageSize");
    const qs = search.toString();
    return qs ? `/admin/audit?${qs}` : "/admin/audit";
  };

  return (
    <PortalPage
      title="Audit log"
      stickyHeader
      description="Every consequential action, who took it and when. Scoped to your divisions."
      actions={
        <ExportCsv
          filename={`zirah-audit-${new Date().toISOString().slice(0, 10)}.csv`}
          headers={["When (UTC)", "Action", "Entity type", "Entity id", "Actor", "Subject"]}
          rows={result.data.map((e) => [
            new Date(e.createdAt).toISOString(),
            e.action,
            e.entityType,
            e.entityId ?? "",
            e.actor ? `${e.actor.firstName} ${e.actor.lastName}` : "System",
            e.subject ? `${e.subject.firstName} ${e.subject.lastName}` : "",
          ])}
        />
      }
    >
      <Card className="mb-6">
        <CardHeader title="Filter" description="Search by action, entity or actor." />
        <CardBody>
          <form className="flex flex-wrap items-end gap-3" action="/admin/audit">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs text-muted">Search</span>
              <input name="q" defaultValue={params.q ?? ""} placeholder="action, entity id…" className="h-10 rounded-lg border border-line bg-surface px-3 text-sm" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs text-muted">Entity type</span>
              <input name="entityType" defaultValue={params.entityType ?? ""} placeholder="Course, User…" className="h-10 rounded-lg border border-line bg-surface px-3 text-sm" />
            </label>
            <button type="submit" className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white">Apply</button>
          </form>
        </CardBody>
      </Card>

      <DataTable<Entry>
        caption={`Audit entries (${result.total})`}
        rows={result.data}
        rowKey={(e) => e.id}
        empty={{ icon: ScrollText, title: "No entries", description: "Actions will appear here as soon as they happen." }}
        columns={[
          { key: "when", header: "When", cell: (e) => <span className="font-medium text-ink">{formatDate(e.createdAt)}<span className="block text-xs font-normal text-muted">{formatTime(e.createdAt)}</span></span> },
          { key: "action", header: "Action", cell: (e) => <span className="font-mono text-xs text-ink">{e.action}</span> },
          { key: "entity", header: "Entity", hideOnMobile: true, cell: (e) => `${e.entityType} · ${e.entityId ? `${e.entityId.slice(0, 8)}…` : "—"}` },
          { key: "actor", header: "Actor", cell: (e) => (e.actor ? `${e.actor.firstName} ${e.actor.lastName}` : "System") },
          { key: "subject", header: "Subject", hideOnMobile: true, cell: (e) => (e.subject ? `${e.subject.firstName} ${e.subject.lastName}` : "—") },
        ]}
      />
      <PaginationLinks page={result.page} pageCount={pageCount} total={result.total} pageSize={result.pageSize} href={pageHref} />
    </PortalPage>
  );
}
