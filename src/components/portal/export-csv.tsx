"use client";

import { Download } from "lucide-react";
import { Button } from "../ui";

/** One row: the cells in header order. Plain data, so a server page can build it. */
export type CsvCell = string | number | null | undefined;

/** One CSV cell: quoted only when it has to be, so the file stays readable. */
function cell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Downloads the rows currently on screen as a spreadsheet. The file is built in
 * the browser: what the user sees is exactly what they get, page order intact.
 */
export function ExportCsv({
  filename,
  headers,
  rows,
  label = "Export CSV",
  className,
}: {
  filename: string;
  headers: string[];
  rows: CsvCell[][];
  label?: string;
  className?: string;
}) {
  const run = () => {
    const lines = [headers.map(cell).join(",")];
    for (const row of rows) lines.push(row.map(cell).join(","));
    // The BOM keeps Excel from mangling non-ASCII names.
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      leftIcon={<Download />}
      onClick={run}
      disabled={rows.length === 0}
      className={className}
      title={rows.length === 0 ? "Nothing on this page to export" : `Download ${rows.length} rows`}
    >
      {label}
    </Button>
  );
}
