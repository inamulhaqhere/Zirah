import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, EmptyState } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge } from "@/components/portal";
import { AppealForm, type AppealRecord } from "@/components/portal/student/appeal-form";
import { dateAttributes, formatDate, formatDateTime } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";

export const metadata: Metadata = { title: "Attendance appeals" };

type RecordRow = { id: string; status: string; session?: { title: string; startsAt: string } | null; startsAt?: string | null; title?: string | null };
type Appeal = {
  id: string; status: string; reason: string; requestedStatus: string; currentStatus: string;
  createdAt: string; reviewedAt: string | null; reviewerNote: string | null;
  sessionTitle: string; sessionStartsAt: string;
};

export default function AppealsPage() {
  return (
    <Deferred>
      <Appeals />
    </Deferred>
  );
}

async function Appeals() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const [recordsResult, appealsResult] = await Promise.all([
    load<unknown>("/api/student/attendance"),
    load<unknown>("/api/student/attendance/appeals"),
  ]);

  const records: AppealRecord[] = recordsResult.ok
    ? rowsOf<RecordRow>(recordsResult.data)
        .filter((row) => row.status !== "PRESENT")
        .slice(0, 40)
        .map((row) => ({
          id: row.id,
          status: row.status,
          label: `${row.session?.title ?? row.title ?? "Class"} · ${formatDate(row.session?.startsAt ?? row.startsAt, timeZone)}`,
        }))
    : [];
  const appeals: Appeal[] = appealsResult.ok ? rowsOf<Appeal>(appealsResult.data) : [];

  return (
    <PortalPage title="Attendance appeals" description="If a class was marked wrongly, ask the mentor to correct it. Every appeal is reviewed by the mentor who taught the class.">
      {!recordsResult.ok || !appealsResult.ok ? (
        <LoadError error={!recordsResult.ok ? recordsResult.error : !appealsResult.ok ? appealsResult.error : null} />
      ) : (
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Request a correction" description={records.length ? "Recent classes that are not marked present." : undefined} />
            <CardBody>
              {records.length === 0 ? (
                <EmptyState icon={CalendarCheck} title="Nothing to correct" description="Every recent class is already marked present, or there is no attendance on record yet." />
              ) : (
                <AppealForm records={records} />
              )}
            </CardBody>
          </Card>

          <DataTable<Appeal>
            caption="Your appeals"
            rows={appeals}
            rowKey={(a) => a.id}
            empty={{ icon: CalendarCheck, title: "No appeals yet", description: "Requests you send appear here with the decision." }}
            columns={[
              {
                key: "class", header: "Class",
                cell: (a) => (
                  <span className="flex flex-col">
                    <span className="font-medium text-ink">{a.sessionTitle}</span>
                    <time className="text-xs text-muted" {...dateAttributes(a.sessionStartsAt)}>{formatDate(a.sessionStartsAt, timeZone)}</time>
                  </span>
                ),
              },
              { key: "change", header: "Requested change", cell: (a) => `${a.currentStatus.toLowerCase()} → ${a.requestedStatus.toLowerCase()}` },
              { key: "reason", header: "Reason", hideOnMobile: true, cell: (a) => <span className="line-clamp-2 max-w-xs text-sm text-muted">{a.reason}</span> },
              { key: "sent", header: "Sent", hideOnMobile: true, cell: (a) => formatDateTime(a.createdAt, timeZone) },
              { key: "status", header: "Status", cell: (a) => <StatusBadge status={a.status} /> },
              { key: "note", header: "Mentor note", hideOnMobile: true, cell: (a) => a.reviewerNote ?? "—" },
            ]}
          />
        </div>
      )}
    </PortalPage>
  );
}
