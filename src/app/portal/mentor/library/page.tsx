import type { Metadata } from "next";
import { Library } from "lucide-react";
import { PortalPage, Badge } from "@/components/ui";
import { DataTable } from "@/components/portal";
import { apiGet } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Library" };

type Resource = {
  id: string; title: string; kind: string; url: string | null; createdAt: string;
  course: { id: string; title: string; code: string } | null;
  module: { id: string; title: string } | null;
  fileAsset: { id: string; fileName: string; mimeType: string; sizeBytes: number } | null;
};

export default async function MentorLibraryPage() {
  const resources = await apiGet<Resource[]>("/api/mentor/library");
  return (
    <PortalPage title="Library" description="Material attached to the courses you teach, plus what you uploaded.">
      <DataTable<Resource>
        caption="Course library"
        rows={resources}
        rowKey={(r) => r.id}
        empty={{ icon: Library, title: "No material yet", description: "Resources uploaded for your courses appear here." }}
        columns={[
          {
            key: "title", header: "Resource",
            cell: (r) => (
              <span className="font-medium text-ink">
                {r.title}
                <span className="block text-xs font-normal text-muted">{r.course ? `${r.course.code} · ${r.course.title}` : "General"}{r.module ? ` · ${r.module.title}` : ""}</span>
              </span>
            ),
          },
          { key: "kind", header: "Type", cell: (r) => <Badge variant="neutral">{r.kind}</Badge> },
          { key: "file", header: "File", hideOnMobile: true, cell: (r) => r.fileAsset?.fileName ?? "External link" },
          { key: "added", header: "Added", hideOnMobile: true, cell: (r) => formatDate(r.createdAt) },
          {
            key: "open", header: "", className: "whitespace-nowrap",
            cell: (r) => (r.url
              ? <a href={r.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand underline-offset-4 hover:underline">Open</a>
              : r.fileAsset ? <a href={`/api/files/${r.fileAsset.id}`} className="text-sm font-medium text-brand underline-offset-4 hover:underline">Download</a> : "—"),
          },
        ]}
      />
    </PortalPage>
  );
}
