import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge, FilterTabs, ListToolbar, SectionHead } from "@/components/ui";
import { DataTable } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatDate } from "@/lib/client/format";

export const metadata: Metadata = { title: "Feedback" };

type Feedback = {
  id: string; category: string; message: string; createdAt: string;
  student: { id: string; firstName: string; lastName: string };
};

type RosterRow = {
  student?: { id: string; firstName: string; lastName: string; email: string } | null;
  course?: { id: string; title: string; code: string } | null;
};

const PATH = "/portal/mentor/feedback";
const CATEGORIES = ["", "FEEDBACK", "PRAISE", "CONCERN", "IMPROVEMENT"] as const;

function hrefFor(patch: { category?: string; q?: string }) {
  const params = new URLSearchParams();
  if (patch.category) params.set("category", patch.category);
  if (patch.q) params.set("q", patch.q);
  const query = params.toString();
  return query ? `${PATH}?${query}` : PATH;
}

export default async function MentorFeedbackPage({ searchParams }: { searchParams?: Promise<{ category?: string; q?: string }> }) {
  const params = (await searchParams) ?? {};
  const [rows, roster] = await Promise.all([
    apiGet<Feedback[]>("/api/mentor/feedback"),
    apiGet<RosterRow[]>("/api/mentor/students").catch(() => [] as RosterRow[]),
  ]);

  const studentOptions = Array.from(
    new Map(
      roster
        .filter((row) => row.student?.id)
        .map((row) => [
          row.student!.id,
          { value: row.student!.id, label: `${row.student!.firstName} ${row.student!.lastName}${row.course?.code ? ` · ${row.course.code}` : ""}` },
        ])
    ).values()
  ).sort((a, b) => a.label.localeCompare(b.label));

  const category = params.category ?? "";
  const query = (params.q ?? "").trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (category && row.category !== category) return false;
    if (!query) return true;
    return `${row.student.firstName} ${row.student.lastName} ${row.message}`.toLowerCase().includes(query);
  });

  const count = (value: string) => (value ? rows.filter((row) => row.category === value).length : rows.length);

  return (
    <PortalPage title="Feedback" description="Notes you have shared with students about their progress.">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="Write feedback" description="The student and their academic manager both see this." />
          <CardBody>
            <JsonForm
              path="/api/mentor/feedback"
              submitLabel="Send feedback"
              fields={[
                {
                  name: "studentId",
                  label: "Student",
                  type: "select",
                  required: true,
                  options: studentOptions,
                  help: studentOptions.length === 0 ? "No students on your roster yet." : "Pick from the students you teach.",
                },
                { name: "category", label: "Type", type: "select", defaultValue: "FEEDBACK", options: [
                  { value: "FEEDBACK", label: "General feedback" },
                  { value: "PRAISE", label: "Praise" },
                  { value: "CONCERN", label: "Concern" },
                  { value: "IMPROVEMENT", label: "Improvement" },
                ] },
                { name: "message", label: "Message", type: "textarea", required: true },
              ]}
            />
          </CardBody>
        </Card>

        <div className="flex flex-col gap-4">
          <SectionHead title="Feedback given" count={filtered.length} description="Newest first, with the note you wrote." />
          <div className="flex flex-col gap-3">
            <FilterTabs
              label="Filter feedback by type"
              active={category}
              href={(value) => hrefFor({ category: value, q: params.q })}
              items={CATEGORIES.map((value) => ({
                value,
                label: value ? value.charAt(0) + value.slice(1).toLowerCase() : "All",
                count: count(value),
              }))}
            />
            <ListToolbar
              action={PATH}
              query={params.q ?? ""}
              params={{ category: category || undefined }}
              placeholder="Search student or message"
              count={{ shown: filtered.length, total: rows.length }}
              clearHref={hrefFor({ category: category || undefined })}
            />
          </div>

          <DataTable<Feedback>
            caption="Feedback given"
            rows={filtered}
            rowKey={(f) => f.id}
            zebra
            empty={{
              icon: MessageSquare,
              title: rows.length === 0 ? "No feedback yet" : "No feedback matches this filter",
              description: rows.length === 0 ? "Feedback you write shows up here." : "Clear the filters to see everything you have sent.",
            }}
            columns={[
              { key: "student", header: "Student", cell: (f) => <span className="font-medium text-ink">{f.student.firstName} {f.student.lastName}</span> },
              { key: "category", header: "Type", cell: (f) => <Badge variant={f.category === "CONCERN" ? "amber" : f.category === "PRAISE" ? "green" : "neutral"}>{f.category}</Badge> },
              { key: "message", header: "Message", className: "max-w-96", cell: (f) => <span className="line-clamp-2">{f.message}</span> },
              { key: "date", header: "Sent", hideOnMobile: true, cell: (f) => formatDate(f.createdAt) },
            ]}
          />
        </div>
      </div>
    </PortalPage>
  );
}
