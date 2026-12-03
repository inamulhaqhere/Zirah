import type { Metadata } from "next";
import { Award, Download, ShieldCheck } from "lucide-react";
import { ButtonLink, PortalPage, buttonClasses } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge, type Column } from "@/components/portal";
import { CopyLinkButton } from "@/components/portal/copy-link-button";
import { CertificatePreview } from "@/components/portal/certificate-preview";
import { dateAttributes, formatDate, formatNumber } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import type { CertificateItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Certificates" };

export default function CertificatesPage() {
  return (
    <Deferred>
      <Certificates />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Certificates() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown[]>("/api/student/certificates");

  const rows = result.ok ? rowsOf<CertificateItem>(result.data) : [];
  const featured = rows.find((row) => (row.status ?? "ACTIVE") === "ACTIVE") ?? null;

  return (
    <PortalPage title="Certificates" description="Certificates you have earned. Each one can be checked by its certificate ID.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : (
        <div className="flex flex-col gap-5">
          {featured && (
            <CertificatePreview
              studentName={featured.studentName || "Zirah Academy graduate"}
              courseTitle={featured.courseTitle || featured.course?.title || "Course"}
              certificateId={featured.certificateId ?? featured.id ?? "—"}
              issuedAt={featured.issueDate ?? null}
              grade={featured.finalGrade ?? null}
              timeZone={timeZone}
            />
          )}
          <DataTable
            caption="Your certificates"
            rows={rows}
            rowKey={(row, index) => row.id ?? row.certificateId ?? String(index)}
            columns={columns(timeZone)}
            empty={{
              icon: Award,
              art: "certificates",
              title: "No certificates yet",
              description: "A certificate is issued when you complete a course.",
            }}
          />
        </div>
      )}
    </PortalPage>
  );
}

function columns(timeZone: string | null): Column<CertificateItem>[] {
  return [
    {
      key: "course",
      header: "Course",
      cell: (row) => <span className="font-semibold text-ink">{row.courseTitle || row.course?.title || "Certificate"}</span>,
    },
    { key: "id", header: "Certificate ID", hideOnMobile: true, cell: (row) => <span className="font-mono text-xs text-ink-700">{row.certificateId}</span> },
    {
      key: "issued",
      header: "Issued",
      className: "whitespace-nowrap",
      cell: (row) => (row.issueDate ? <time {...dateAttributes(row.issueDate)}>{formatDate(row.issueDate, timeZone)}</time> : "—"),
    },
    { key: "grade", header: "Final grade", hideOnMobile: true, cell: (row) => (row.finalGrade == null ? "—" : formatNumber(row.finalGrade)) },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <span className={row.status === "ACTIVE" ? "inline-block animate-zirah-pop" : "inline-block"}>
          <StatusBadge status={row.status ?? "ACTIVE"} />
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "whitespace-nowrap",
      cell: (row) => {
        const id = row.id ?? row.certificateId;
        // A plain anchor: the PDF is a file download, not a page to prefetch.
        const pdf =
          id && row.status !== "REVOKED" ? (
            <a href={`/api/certificates/${encodeURIComponent(id)}/pdf`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              <Download className="size-4" strokeWidth={1.75} aria-hidden />
              PDF
            </a>
          ) : null;
        return (
          <span className="flex flex-wrap items-center gap-2">
            {pdf}
            <ButtonLink href={`/verify/${encodeURIComponent(row.certificateId)}`} variant="ghost" size="sm" leftIcon={<ShieldCheck />}>
              Verify
            </ButtonLink>
            <CopyLinkButton path={`/verify/${encodeURIComponent(row.certificateId)}`} label="Share" copiedLabel="Link copied" />
          </span>
        );
      },
    },
  ];
}
