import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { DataTable, Deferred, LoadError, StatusBadge } from "@/components/portal";
import { JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDateTime } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";

export const metadata: Metadata = { title: "Doubts" };

type Thread = {
  id: string; title: string; status: string; lastMessageAt: string; messageCount: number; unread: boolean;
  course: { id: string; title: string; code: string } | null;
  mentor: { id: string; firstName: string; lastName: string } | null;
  lastMessage: { role: string; content: string; createdAt: string } | null;
};

export default function DoubtsPage() {
  return (
    <Deferred>
      <Doubts />
    </Deferred>
  );
}

async function Doubts() {
  const [result, coursesResult] = await Promise.all([load<unknown>("/api/student/doubts"), load<unknown[]>("/api/student/courses")]);
  const threads: Thread[] = result.ok ? rowsOf<Thread>(result.data) : [];
  const open = threads.filter((t) => t.status !== "CLOSED").length;
  const courseOptions = coursesResult.ok
    ? rowsOf<{ courseId: string; course?: { title?: string; code?: string } | null }>(coursesResult.data)
        .filter((row) => row.courseId)
        .map((row) => ({
          value: row.courseId,
          label: [row.course?.title, row.course?.code].filter(Boolean).join(" · ") || row.courseId,
        }))
    : [];

  return (
    <PortalPage title="Doubts" description="Ask your mentor a question and keep the whole thread in one place.">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="Ask a question" description="Your mentor for the course is notified and replies here." />
          <CardBody>
            <JsonForm
              path="/api/student/doubts"
              submitLabel="Send question"
              fields={[
                { name: "title", label: "Subject", required: true, placeholder: "e.g. Normalisation in 3NF — why is this table not in 3NF?" },
                {
                  name: "courseId",
                  label: "Course",
                  type: "select",
                  help: "Optional. Pick the course this is about, or leave it as a general question.",
                  options: [{ value: "", label: "General question (no course)" }, ...courseOptions],
                },
                { name: "message", label: "Your question", type: "textarea", required: true, help: "Include what you tried and where you got stuck." },
              ]}
            />
          </CardBody>
        </Card>

        {!result.ok ? (
          <LoadError error={result.error} />
        ) : (
          <DataTable<Thread>
            caption={open > 0 ? `${open} open ${open === 1 ? "thread" : "threads"}` : "Your threads"}
            rows={threads}
            rowKey={(t) => t.id}
            empty={{ icon: MessagesSquare, title: "No questions yet", description: "Ask above and the thread appears here with your mentor's reply." }}
            columns={[
              {
                key: "title", header: "Thread",
                cell: (t) => (
                  <span className="flex flex-col">
                    <Link href={`/portal/student/doubts/${t.id}`} className="font-medium text-accent hover:underline">{t.title}</Link>
                    <span className="line-clamp-1 text-xs font-normal text-muted">
                      {t.lastMessage ? `${t.lastMessage.role === "mentor" ? "Mentor" : "You"}: ${t.lastMessage.content}` : "No messages"}
                    </span>
                  </span>
                ),
              },
              { key: "course", header: "Course", hideOnMobile: true, cell: (t) => t.course?.code ?? "General" },
              { key: "replies", header: "Messages", hideOnMobile: true, cell: (t) => t.messageCount },
              { key: "updated", header: "Updated", hideOnMobile: true, cell: (t) => formatDateTime(t.lastMessageAt) },
              {
                key: "status", header: "Status",
                cell: (t) => (
                  <span className="flex items-center gap-2">
                    <StatusBadge status={t.status} />
                    {t.unread && <Badge variant="red">New reply</Badge>}
                  </span>
                ),
              },
            ]}
          />
        )}
      </div>
    </PortalPage>
  );
}
