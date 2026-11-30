import { PortalPage, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { loadRaw } from "@/lib/client/server";
import { formatDateTime, formatMoney, personName } from "@/lib/client/format";

type Payment = {
  id: string; amount: number; currency: string; status: string; provider: string; providerReference: string; notes: string | null; createdAt: string;
  student: { firstName: string; lastName: string; email: string };
  recordedBy: { firstName: string; lastName: string } | null;
  enrollment: { id: string; status: string; course: { code: string; title: string }; division: { code: string; name: string } };
};
type Result = { data: Payment[]; total: number; page: number; pageSize: number };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ page?: string; status?: string }> }) {
  const query = await searchParams;
  const loaded = await loadRaw<Result>("/api/admin/payments", { page: query.page ?? 1, pageSize: 50, ...(query.status ? { status: query.status } : {}) });
  if (!loaded.ok) return <PageLoadError title="Payments" error={loaded.error} />;
  const result = loaded.data;
  return (
    <PortalPage title="Payments" description="External payments recorded by authorized staff. No gateway or automatic payment success is simulated.">
      <div className="mb-5 flex flex-wrap gap-2">{["", "PENDING", "VERIFIED", "REJECTED"].map((status) => <a key={status} href={status ? `/admin/payments?status=${status}` : "/admin/payments"} className={`rounded-full border px-4 py-2 text-sm ${query.status === status || (!query.status && !status) ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}>{status || "All"}</a>)}</div>
      <DataTable<Payment> caption="Payment records" rows={result.data} rowKey={(p) => p.id} empty={{ title: "No payment records", description: "Record an external payment from Admissions after checking its real-world reference." }} columns={[
        { key: "student", header: "Student", cell: (p) => <span>{personName(p.student)}<span className="block text-xs text-muted">{p.student.email}</span></span> },
        { key: "course", header: "Enrollment", cell: (p) => <span>{p.enrollment.course.code}<span className="block text-xs text-muted">{p.enrollment.division.code} · {p.enrollment.status}</span></span> },
        { key: "amount", header: "Amount", cell: (p) => formatMoney(p.amount, p.currency) },
        { key: "reference", header: "External reference", cell: (p) => <span className="break-all">{p.providerReference}<span className="block text-xs text-muted">{p.provider}</span></span> },
        { key: "status", header: "Status", cell: (p) => <Badge variant={p.status === "VERIFIED" ? "green" : p.status === "REJECTED" ? "red" : "amber"}>{p.status}</Badge> },
        { key: "recorded", header: "Recorded", cell: (p) => <span>{formatDateTime(p.createdAt)}<span className="block text-xs text-muted">{p.recordedBy ? `by ${personName(p.recordedBy)}` : ""}</span></span> },
      ]} />
      <p className="mt-4 text-sm text-muted">{result.total} records · page {result.page}</p>
    </PortalPage>
  );
}
