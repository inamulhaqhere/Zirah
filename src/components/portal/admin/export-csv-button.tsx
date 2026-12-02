"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui";
import { downloadCsv, type CsvColumn } from "@/lib/client/csv";

/** Exports exactly the rows the server page was given; no second query. */
export function ExportCsvButton<T>({ filename, rows, columns, label = "Export CSV" }: { filename: string; rows: T[]; columns: CsvColumn<T>[]; label?: string }) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={() => downloadCsv(filename, rows, columns)} disabled={rows.length === 0}>
      <Download className="size-4" aria-hidden /> {label}
    </Button>
  );
}
