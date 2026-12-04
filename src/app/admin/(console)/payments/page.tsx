import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, FilterTabs, PaginationLinks } from "@/components/ui";
import { DataTable, ExportCsv, PageLoadError, StatusBadge, type SortDirection } from "@/components/portal";
import { PaymentReview } from "@/components/portal/payment-review";
import { loadRaw } from "@/lib/client/server";
import { formatDateTime, formatMoney, personName } from "@/lib/client/format";

type Payment = {
  id: string; amount: number; currency: string; status: string; provider: string; providerReference: string; notes: string | null; createdAt: string;
  receiptAssetId: string | null; verifiedAt: string | null;
  student: { id: string; firstName: string; lastName: string; email: string };
  recordedBy: { firstName: string; lastName: string } | null;
  enrollment: { id: string; status: string; course: { code: string; title: string }; division: { code: string; name: string } };
};
type Result = { data: Payment[]; total: number; page: number; pageSize: number };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ page?: string; status?: string; sort?: string; dir?: string }> }) {
  await requireAdminPage("/admin/payments");
  const query = await searchParams;
  const loaded = await loadRaw<Result>("/api/admin/payments", { page: query.page ?? 1, pageSize: 50, ...(query.status ? { status: query.status } : {}), ...(query.sort ? { sort: query.sort, dir: query.dir ?? "desc" } : {}) });
  if (!loaded.ok) return <PageLoadError title="Payments" error={loaded.error} />;
  const result = loaded.data;
  const status = query.status ?? "";
  const sortDir: SortDirection = query.dir === "asc" ? "asc" : "desc";
  const hrefFor = (patch: { status?: string; page?: number; sort?: string; dir?: string }) => {
    const merged: Record<string, string | number | undefined> = { status, sort: query.sort, dir: query.dir, page: query.page, ...patch };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) {
      if (value === undefined || value === "") continue;
      if (key === "page" && Number(value) === 1) continue;
      params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `/admin/payments?${qs}` : "/admin/payments";
  };
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  return (
    <PortalPage
      title="Payments"
      stickyHeader
      description="External payments recorded by authorized staff. No gateway or automatic payment success is simulated."
      actions={
        <ExportCsv
          filename={`zirah-payments-${new Date().toISOString().slice(0, 10)}.csv`}
          headers={["Student", "Email", "Course", "Division", "Amount", "Currency", "Reference", "Provider", "Status", "Recorded (UTC)", "Recorded by"]}
          rows={result.data.map((p) => [
            personName(p.student),
            p.student.email,
            p.enrollment.course.code,
            p.enrollment.division.code,
            p.amount,
            p.currency,
            p.providerReference,
            p.provider,
            p.status,
            new Date(p.createdAt).toISOString(),
            p.recordedBy ? personName(p.recordedBy) : "",
          ])}
        />
      }
    >
      <FilterTabs
        label="Filter payments by status"
        className="mb-5"
        active={status}
        href={(value) => hrefFor({ status: value, page: undefined })}
        items={[
          { value: "", label: "All" },
          { value: "PENDING", label: "Pending" },
          { value: "AWAITING_PAYMENT", label: "Awaiting payment" },
          { value: "RECORDED", label: "Recorded" },
          { value: "VERIFIED", label: "Verified" },
          { value: "FAILED", label: "Failed" },
          { value: "REFUNDED", label: "Refunded" },
        ]}
      />
      <DataTable<Payment> caption="Payment records" rows={result.data} rowKey={(p) => p.id} zebra totals={{
        label: `Page total (${result.data.length})`,
        values: {
          amount: formatMoney(
            result.data.filter((p) => p.status === "VERIFIED" || p.status === "RECORDED").reduce((sum, p) => sum + p.amount, 0),
            result.data[0]?.currency ?? "PKR"
          ),
        },
      }} sort={{ column: query.sort ?? "created", dir: sortDir, href: (column, dir) => hrefFor({ sort: column, dir, page: undefined }) }} empty={{ title: "No payment records", description: "Record an external payment from Admissions after checking its real-world reference." }} columns={[
        { key: "student", header: "Student", sortable: true, cell: (p) => <a href={`/admin/students/${p.student.id}`} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"><span className="font-medium underline-offset-4 hover:underline">{personName(p.student)}</span><span className="block text-xs text-muted">{p.student.email}</span></a> },
        { key: "course", header: "Enrollment", cell: (p) => <span>{p.enrollment.course.code}<span className="block text-xs text-muted">{p.enrollment.division.code} · {p.enrollment.status}</span></span> },
        { key: "amount", header: "Amount", sortable: true, cell: (p) => formatMoney(p.amount, p.currency) },
        { key: "reference", header: "External reference", cell: (p) => <span className="break-all">{p.providerReference}<span className="block text-xs text-muted">{p.provider}</span></span> },
        { key: "status", header: "Status", sortable: true, cell: (p) => <StatusBadge status={p.status} /> },
        { key: "receipt", header: "Receipt", cell: (p) => p.receiptAssetId ? <a href={`/api/files/${p.receiptAssetId}`} target="_blank" rel="noreferrer" className="rounded font-semibold text-red-700 underline-offset-4 hover:text-red hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red">Open</a> : <span className="text-xs text-muted">None</span> },
        { key: "recorded", header: "Recorded", cell: (p) => <span>{formatDateTime(p.createdAt)}<span className="block text-xs text-muted">{p.recordedBy ? `by ${personName(p.recordedBy)}` : ""}</span></span> },
        { key: "review", header: "Review", cell: (p) => <PaymentReview paymentId={p.id} status={p.status} amount={formatMoney(p.amount, p.currency)} /> },
      ]} />
      <PaginationLinks page={result.page} pageCount={pageCount} total={result.total} pageSize={result.pageSize} href={(next) => hrefFor({ page: next })} />
    </PortalPage>
  );
}
