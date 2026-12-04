import type { Metadata } from "next";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge, FilterTabs, ListToolbar, SectionHead } from "@/components/ui";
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

type RosterRow = {
  student?: { id: string; firstName: string; lastName: string; email: string } | null;
  course?: { id: string; title: string; code: string } | null;
  batch?: { id: string; name: string; code: string } | null;
};

const severityVariant = (severity: string) => (severity === "HIGH" ? "red" : severity === "MEDIUM" ? "amber" : "neutral") as "red" | "amber" | "neutral";

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "RESOLVED", label: "Resolved" },
] as const;

const PATH = "/portal/mentor/alerts";

function hrefFor(patch: { status?: string; severity?: string; q?: string }) {
  const params = new URLSearchParams();
  if (patch.status) params.set("status", patch.status);
  if (patch.severity) params.set("severity", patch.severity);
  if (patch.q) params.set("q", patch.q);
  const query = params.toString();
  return query ? `${PATH}?${query}` : PATH;
}

export default async function MentorAlertsPage({ searchParams }: { searchParams?: Promise<{ status?: string; severity?: string; q?: string }> }) {
  const params = (await searchParams) ?? {};
  const [alerts, roster] = await Promise.all([
    apiGet<Alert[]>("/api/mentor/alerts"),
    apiGet<RosterRow[]>("/api/mentor/students").catch(() => [] as RosterRow[]),
  ]);

  const studentOptions = Array.from(
    new Map(
      roster
        .filter((row) => row.student?.id)
        .map((row) => [
          row.student!.id,
          {
            value: row.student!.id,
            label: `${row.student!.firstName} ${row.student!.lastName}${row.course?.code ? ` · ${row.course.code}` : ""}`,
          },
        ])
    ).values()
  ).sort((a, b) => a.label.localeCompare(b.label));

  const status = params.status ?? "";
  const severity = params.severity ?? "";
  const query = (params.q ?? "").trim().toLowerCase();

  const filtered = alerts.filter((alert) => {
    if (status && alert.status !== status) return false;
    if (severity && alert.severity !== severity) return false;
    if (!query) return true;
    return `${alert.student.firstName} ${alert.student.lastName} ${alert.student.email} ${alert.course?.code ?? ""} ${alert.type} ${alert.details?.message ?? ""}`
      .toLowerCase()
      .includes(query);
  });

  const count = (value: string) => (value ? alerts.filter((alert) => alert.status === value).length : alerts.length);

  return (
    <PortalPage
      title="Alerts"
      description="Students whose progress or attendance needs attention."
      meta={
        <>
          <span className="rounded-full bg-ink-100 px-2 py-0.5 font-semibold text-ink-600 tabular-nums">{alerts.length} raised</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 tabular-nums">{alerts.filter((a) => a.severity === "HIGH").length} high severity</span>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="Raise an alert" description="Pick the student from your roster — no IDs to copy." />
          <CardBody>
            <JsonForm
              path="/api/mentor/alerts"
              submitLabel="Raise alert"
              fields={[
                {
                  name: "studentId",
                  label: "Student",
                  type: "select",
                  required: true,
                  options: studentOptions.length > 0 ? studentOptions : [],
                  help: studentOptions.length === 0 ? "No students on your roster yet." : undefined,
                },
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

        <div className="flex flex-col gap-4">
          <SectionHead
            title="Raised alerts"
            count={filtered.length}
            description="Newest first. Acknowledge once you have spoken to the student; resolve when it no longer needs attention."
          />

          <div className="flex flex-col gap-3">
            <FilterTabs
              label="Filter alerts by status"
              active={status}
              href={(value) => hrefFor({ status: value, severity: severity || undefined, q: params.q })}
              items={STATUS_FILTERS.map((filter) => ({ value: filter.value, label: filter.label, count: count(filter.value) }))}
            />
            <ListToolbar
              action={PATH}
              query={params.q ?? ""}
              params={{ status: status || undefined, severity: severity || undefined }}
              placeholder="Search student, course or message"
              count={{ shown: filtered.length, total: alerts.length }}
              clearHref={hrefFor({ status: status || undefined, severity: severity || undefined })}
            >
              <div className="flex flex-wrap gap-1.5">
                {["", "HIGH", "MEDIUM", "LOW"].map((value) => (
                  <Link
                    key={value || "any"}
                    href={hrefFor({ status: status || undefined, severity: value || undefined, q: params.q })}
                    aria-current={severity === value ? "true" : undefined}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      severity === value ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink-600 hover:border-ink-300 hover:text-ink"
                    }`}
                  >
                    {value ? value.charAt(0) + value.slice(1).toLowerCase() : "Any severity"}
                  </Link>
                ))}
              </div>
            </ListToolbar>
          </div>

          <DataTable<Alert>
            caption="Student alerts"
            rows={filtered}
            rowKey={(a) => a.id}
            zebra
            empty={{
              icon: TriangleAlert,
              title: alerts.length === 0 ? "No alerts" : "No alerts match this filter",
              art: "alerts",
              description: alerts.length === 0 ? "Everything looks healthy." : "Clear the filters to see every alert you have raised.",
            }}
            columns={[
              {
                key: "student",
                header: "Student",
                cell: (a) => (
                  <span className="font-medium text-ink">
                    <Link href={`/portal/mentor/students/${a.student.id}`} className="underline-offset-4 hover:text-red-700 hover:underline">
                      {a.student.firstName} {a.student.lastName}
                    </Link>
                    <span className="block text-xs font-normal text-muted">{a.course?.code ?? a.student.email}</span>
                  </span>
                ),
              },
              { key: "type", header: "Type", hideOnMobile: true, cell: (a) => <span className="capitalize">{a.type.replace(/_/g, " ").toLowerCase()}</span> },
              { key: "severity", header: "Severity", cell: (a) => <Badge variant={severityVariant(a.severity)}>{a.severity}</Badge> },
              { key: "raised", header: "Raised", hideOnMobile: true, cell: (a) => formatDate(a.createdAt) },
              { key: "status", header: "Status", cell: (a) => <StatusBadge status={a.status} /> },
              {
                key: "review",
                header: "Review",
                cell: (a) => (a.status === "OPEN" || a.status === "UNDER_REVIEW" ? (
                  <span className="flex flex-wrap gap-2">
                    <ActionButton path={`/api/mentor/alerts/${a.id}/review`} method="POST" body={{ action: "ACKNOWLEDGED" }} label="Acknowledge" size="sm" variant="outline" />
                    <ActionButton path={`/api/mentor/alerts/${a.id}/review`} method="POST" body={{ action: "RESOLVED" }} label="Resolve" size="sm" />
                  </span>
                ) : "—"),
              },
            ]}
          />
        </div>
      </div>
    </PortalPage>
  );
}
