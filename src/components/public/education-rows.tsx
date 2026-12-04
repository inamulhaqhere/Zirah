"use client";

import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui";
import { MAX_EDUCATION_ENTRIES } from "@/lib/apply-document-slots";

export type EducationRow = { institute: string; qualification: string; yearFrom: string; yearTo: string; grade: string };

export const EMPTY_EDUCATION_ROW: EducationRow = { institute: "", qualification: "", yearFrom: "", yearTo: "", grade: "" };

/**
 * Who it is for: someone listing Matric, FSc and maybe a degree on a phone keyboard.
 * One job: each row a school row, in the order it was finished, with the newest first.
 */
export function EducationRows({
  rows,
  onChange,
}: {
  rows: EducationRow[];
  onChange: (next: EducationRow[]) => void;
}) {
  function patch(index: number, key: keyof EducationRow, value: string) {
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg text-text">Education history</h3>
        <p className="text-xs text-subtle">Newest first · up to {MAX_EDUCATION_ENTRIES}</p>
      </div>
      <p className="text-sm text-muted">
        One line per school or course. This becomes the education section of the résumé you can print at the end.
      </p>

      <ol className="space-y-3">
        {rows.map((row, index) => (
          <li key={index} className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-subtle">Entry {index + 1}</p>
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-mist hover:text-danger-600"
                aria-label={`Remove education entry ${index + 1}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-text">Qualification</span>
                <Input
                  value={row.qualification}
                  placeholder="FSc Pre-Engineering"
                  onChange={(e) => patch(index, "qualification", e.target.value)}
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-text">Institute</span>
                <Input value={row.institute} placeholder="Government College, Lahore" onChange={(e) => patch(index, "institute", e.target.value)} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-text">From</span>
                  <Input inputMode="numeric" maxLength={4} value={row.yearFrom} placeholder="2021" onChange={(e) => patch(index, "yearFrom", e.target.value)} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-text">To</span>
                  <Input inputMode="numeric" maxLength={4} value={row.yearTo} placeholder="2023" onChange={(e) => patch(index, "yearTo", e.target.value)} />
                </label>
              </div>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-text">Grade <span className="font-normal text-subtle">(optional)</span></span>
                <Input value={row.grade} placeholder="A grade / 85%" onChange={(e) => patch(index, "grade", e.target.value)} />
              </label>
            </div>
          </li>
        ))}
      </ol>

      {rows.length < MAX_EDUCATION_ENTRIES ? (
        <button
          type="button"
          onClick={() => onChange([...rows, EMPTY_EDUCATION_ROW])}
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm font-semibold text-text transition-colors hover:border-accent hover:text-accent"
        >
          <Plus className="size-4" aria-hidden />
          Add another school
        </button>
      ) : null}
    </div>
  );
}
