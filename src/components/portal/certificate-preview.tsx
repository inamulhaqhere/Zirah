// A framed certificate proof: what the PDF will look like, on screen, before
// the student downloads it. Print styles strip the chrome and keep the sheet.
import { Award, ShieldCheck } from "lucide-react";
import { formatDate } from "@/lib/client/format";

export interface CertificatePreviewProps {
  studentName: string;
  courseTitle: string;
  certificateId: string;
  issuedAt: string | Date | null;
  grade?: number | string | null;
  timeZone?: string | null;
}

export function CertificatePreview({ studentName, courseTitle, certificateId, issuedAt, grade, timeZone }: CertificatePreviewProps) {
  return (
    <figure>
      <div className="relative overflow-hidden rounded-card border border-ink-200 bg-white p-2 shadow-soft">
        <div className="rounded-[10px] border border-ink-200 px-6 py-8 text-center sm:px-12 sm:py-12">
          <p className="desk-section-label flex items-center justify-center gap-2">
            <Award className="size-4 text-accent" aria-hidden /> Certificate of completion
          </p>
          <p className="mt-6 text-xs uppercase tracking-[0.18em] text-muted">Zirah Academy certifies that</p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{studentName}</p>
          <p className="mt-4 text-sm text-muted">has successfully completed</p>
          <p className="mt-1 text-lg font-semibold text-ink">{courseTitle}</p>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t border-line pt-5 text-left">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted">Issue date</p>
              <p className="desk-figure text-sm font-medium text-ink">{issuedAt ? formatDate(issuedAt, timeZone) : "—"}</p>
              <p className="mt-3 text-[11px] uppercase tracking-wide text-muted">Certificate ID</p>
              <p className="font-mono text-xs text-ink-700">{certificateId}</p>
            </div>
            {grade != null && (
              <div className="text-center">
                <p className="text-[11px] uppercase tracking-wide text-muted">Final grade</p>
                <p className="desk-figure text-2xl font-semibold text-ink">{grade}</p>
              </div>
            )}
            <div className="flex items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">
              <ShieldCheck className="size-4" aria-hidden /> Verifiable
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-muted">
        A preview of the issued certificate. The downloaded PDF is the signed copy.
      </figcaption>
    </figure>
  );
}
