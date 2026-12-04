import Link from "next/link";
import { ArrowRight, FileSearch, Inbox, UserCheck } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Badge, FilterTabs, PaginationLinks, RowMenu, StatCard } from "@/components/ui";
import type { BadgeVariant } from "@/components/ui";
import { DataTable, ErrorState } from "@/components/portal";
import { admissionsFunnel, listApplications } from "@/lib/services/admissions";
import type { ApplicationStatus } from "@prisma/client";

const PAGE_SIZE = 20;

const STATUS_TABS: { value: string; label: string }[] = [
  { value: "", label: "Needs a decision" },
  { value: "SUBMITTED", label: "New" },
  { value: "UNDER_REVIEW", label: "In review" },
  { value: "WAITLISTED", label: "Waitlisted" },
  { value: "ADMITTED", label: "Admitted" },
  { value: "DECLINED", label: "Declined" },
  { value: "ALL", label: "All" },
];

const STATUS_TONE: Record<ApplicationStatus, BadgeVariant> = {
  DRAFT: "neutral",
  SUBMITTED: "blue",
  UNDER_REVIEW: "amber",
  WAITLISTED: "amber",
  ADMITTED: "green",
  DECLINED: "red",
  WITHDRAWN: "neutral",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; days?: string; docs?: string }>;
}) {
  const { user } = await requireAdminPage("/admin/applications");
  const query = await searchParams;
  const days = Number(query.days) === 90 ? 90 : 30;
  const docs = query.docs === "incomplete" ? "incomplete" : "all";

  let data, funnel;
  try {
    [data, funnel] = await Promise.all([
      listApplications(user, {
        status: (query.status || undefined) as ApplicationStatus | "ALL" | undefined,
        q: query.q?.trim() || undefined,
        page: Number(query.page) || 1,
        pageSize: PAGE_SIZE,
        docs,
      }),
      admissionsFunnel(days),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The applications queue could not be loaded.";
    return (
      <PortalPage title="Applications">
        <ErrorState title="Applications could not be loaded" description={message} />
      </PortalPage>
    );
  }

  const hrefFor = (patch: { status?: string; q?: string; page?: number; days?: number; docs?: string }) => {
    const merged: Record<string, string | number | undefined> = {
      status: query.status,
      q: query.q,
      days: query.days,
      docs: query.docs,
      ...patch,
    };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) {
      if (value === undefined || value === "" || value === "ALL" || (key === "page" && Number(value) <= 1)) continue;
      if (key === "docs" && value === "all") continue;
      params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `/admin/applications?${qs}` : "/admin/applications";
  };

  const pageCount = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const conversion = funnel.stages.find((s) => s.key === "submitted")?.rate;

  return (
    <PortalPage
      title="Applications"
      stickyHeader
      description="Every online application in your division scope, from first save to enrolled student."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`Started (${days}d)`} value={funnel.stages[0].count} icon={FileSearch} hint="Wizard opened and draft saved" />
        <StatCard label={`Submitted (${days}d)`} value={funnel.stages[1].count} icon={Inbox} hint={conversion !== null ? `${conversion}% of started` : "No applications yet"} />
        <StatCard label="Awaiting a decision" value={funnel.decisions.pending} icon={FileSearch} hint="Submitted or in review" />
        <StatCard label={`Admitted (${days}d)`} value={funnel.decisions.admitted} icon={UserCheck} hint="Ready to convert to a student" />
      </div>

      <div className="mt-8">
        <FilterTabs
          label="Filter applications by status"          className="mb-5"
          active={query.status ?? ""}
          href={(value) => hrefFor({ status: value, page: undefined })}
          items={STATUS_TABS.map((tab) => ({
            value: tab.value,
            label: tab.label,
            count: tab.value === "" ? (data.counts.SUBMITTED ?? 0) + (data.counts.UNDER_REVIEW ?? 0) : tab.value === "ALL" ? data.counts.ALL : (data.counts[tab.value] ?? 0),
          }))}
        />

        <DataTable
          caption="Applications"
          rows={data.rows}
          rowKey={(row) => row.id}
          empty={{
            title: query.status || query.q ? "No applications match this filter" : "No applications yet",
            art: "messages",
            description: query.status || query.q
              ? "Try another stage, or clear the search."
              : "As soon as someone starts the public form at /apply, they appear here.",
          }}
          columns={[
            {
              key: "applicant",
              header: "Applicant",
              cell: (row) => (
                <Link href={`/admin/applications/${row.id}`} className="group block rounded font-medium text-text focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none">
                  <span className="underline-offset-4 group-hover:text-accent group-hover:underline">{row.name}</span>
                  <span className="block text-xs font-normal text-muted">{row.email ?? "no email"}</span>
                </Link>
              ),
            },
            { key: "reference", header: "Reference", cell: (row) => <span className="font-mono text-xs text-muted">{row.reference}</span> },
            { key: "course", header: "Course", cell: (row) => <span className="text-sm">{row.courseTitle ?? "—"}</span> },
            { key: "division", header: "Division", cell: (row) => <Badge variant="neutral">{row.divisionCode ?? "—"}</Badge> },
            {
              key: "docs",
              header: "Docs",
              cell: (row) => (
                <Badge variant={row.docsComplete ? "green" : "amber"}>
                  {row.docsHave}/{row.docsRequired}
                </Badge>
              ),
            },
            { key: "submittedAt", header: "Submitted", cell: (row) => <span className="tabular-nums text-sm text-muted">{formatDate(row.submittedAt)}</span> },
            { key: "status", header: "Status", cell: (row) => <Badge variant={STATUS_TONE[row.status]}>{row.status.replace(/_/g, " ").toLowerCase()}</Badge> },
            {
              key: "actions",
              header: "Actions",
              align: "right",
              cell: (row) => (
                <RowMenu
                  label={`Actions for ${row.name}`}
                  items={[
                    { label: "Open application", href: `/admin/applications/${row.id}` },
                    ...(row.email ? [{ label: "Email applicant", href: `mailto:${row.email}` }] : []),
                  ]}
                />
              ),
            },
          ]}
        />

        {pageCount > 1 ? (
          <div className="mt-5">
            <PaginationLinks
              page={data.page}
              pageCount={pageCount}
              total={data.total}
              href={(page) => hrefFor({ page })}
            />
          </div>
        ) : null}
      </div>

      <p className="mt-6 text-xs text-subtle">
        <Link href={hrefFor({ docs: docs === "incomplete" ? "all" : "incomplete", page: undefined })} className="font-medium text-accent underline-offset-4 hover:underline">
          {docs === "incomplete" ? "Show every application" : "Show only applications missing documents"}
        </Link>
      </p>

      <p className="mt-3 text-xs text-subtle">
        Funnel window: last {days} days ·{" "}
        <Link href={hrefFor({ days: days === 30 ? 90 : 30 })} className="text-accent underline-offset-4 hover:underline">
          show {days === 30 ? 90 : 30} days
        </Link>{" "}
        · <Link href="/admin/applications/funnel" className="text-accent underline-offset-4 hover:underline">full funnel report <ArrowRight className="inline size-3" aria-hidden /></Link>
      </p>
    </PortalPage>
  );
}
