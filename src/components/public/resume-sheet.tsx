import { Mail, MapPin, Phone } from "lucide-react";
import type { ResumeSheet } from "@/lib/services/application-resume";
import { PrintButton } from "@/components/public/print-button";

function when(entry: { yearFrom: number | null; yearTo: number | null }): string {
  if (entry.yearFrom && entry.yearTo) return entry.yearFrom === entry.yearTo ? String(entry.yearFrom) : `${entry.yearFrom}–${entry.yearTo}`;
  if (entry.yearTo) return String(entry.yearTo);
  if (entry.yearFrom) return `${entry.yearFrom}–`;
  return "—";
}

/**
 * The same sheet the applicant prints and staff read. Deliberately one column, no branding noise:
 * it has to survive a black-and-white printer and a two-page fax-style scan.
 */
export function ResumeSheetView({ sheet, staff }: { sheet: ResumeSheet; staff?: boolean }) {
  const contact = [
    sheet.email ? { icon: Mail, text: sheet.email } : null,
    sheet.phone ? { icon: Phone, text: sheet.phone } : null,
    sheet.city ? { icon: MapPin, text: sheet.city } : null,
  ].filter(Boolean) as { icon: typeof Mail; text: string }[];

  return (
    <article className="print-sheet mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-6 sm:p-10">
      <header className="border-b border-border pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">ZIRAH Academy · Applicant résumé</p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-text">{sheet.name}</h1>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
          {contact.map(({ icon: Icon, text }) => (
            <span key={text} className="inline-flex items-center gap-1.5">
              <Icon className="size-3.5 shrink-0" aria-hidden />
              {text}
            </span>
          ))}
        </div>
      </header>

      <section className="mt-6">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">Objective</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-text">
          {sheet.objective?.trim() || "Course objective not provided."}
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">Education</h2>
        {sheet.entries.length > 0 ? (
          <table className="mt-2 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-subtle">
                <th scope="col" className="py-2 pr-3 font-semibold">Qualification</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Institute</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Years</th>
                <th scope="col" className="py-2 font-semibold">Grade</th>
              </tr>
            </thead>
            <tbody>
              {sheet.entries.map((entry) => (
                <tr key={entry.id} className="border-b border-border/60 align-top">
                  <td className="py-2 pr-3 font-medium text-text">{entry.qualification}</td>
                  <td className="py-2 pr-3 text-text">{entry.institute}</td>
                  <td className="py-2 pr-3 whitespace-nowrap text-muted">{when(entry)}</td>
                  <td className="py-2 text-muted">{entry.grade ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {sheet.educationSummary?.trim() ? (
          <p className={`${sheet.entries.length > 0 ? "mt-3" : "mt-2"} whitespace-pre-line text-sm leading-relaxed text-text`}>
            {sheet.educationSummary}
          </p>
        ) : sheet.entries.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No education history provided.</p>
        ) : null}
      </section>

      <section className="mt-6">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">Applying for</h2>
        <p className="mt-2 text-sm text-text">{sheet.courseTitle ?? "Course to be confirmed"}</p>
        <p className="mt-1 text-xs text-muted">
          Reference {sheet.reference} · {sheet.divisionCode ?? "—"} division · applied {sheet.createdAt.slice(0, 10)}
        </p>
      </section>

      {staff ? (
        <section className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">Documents on file</h2>
          <p className="mt-2 text-sm text-text">{sheet.documentKinds.length > 0 ? sheet.documentKinds.join(", ") : "None attached"}</p>
        </section>
      ) : null}

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-subtle">
          {sheet.submittedAt ? `Submitted ${sheet.submittedAt.slice(0, 10)}` : "Draft — not submitted yet"} · {sheet.status.replace("_", " ").toLowerCase()}
        </p>
        <PrintButton label={staff ? "Print" : "Print or save as PDF"} />
      </footer>
    </article>
  );
}
