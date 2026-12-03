import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { PortalPage, Badge } from "@/components/ui";
import { DataTable, StatusBadge } from "@/components/portal";
import { apiGet } from "@/lib/client/server";
import { formatDateTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Doubts" };

type Thread = {
  id: string; title: string; status: string; lastMessageAt: string; messageCount: number; unread: boolean;
  student: { id: string; firstName: string; lastName: string; email: string };
  course: { id: string; title: string; code: string } | null;
  lastMessage: { role: string; content: string; createdAt: string } | null;
};

export default async function MentorDoubtsPage() {
  const threads = await apiGet<Thread[]>("/api/mentor/doubts");
  const waiting = threads.filter((t) => t.status === "OPEN").length;

  return (
    <PortalPage title="Doubts" description={waiting > 0 ? `${waiting} ${waiting === 1 ? "question is" : "questions are"} waiting for a reply.` : "Questions your students asked, newest first."}>
      <DataTable<Thread>
        caption="Student questions"
        rows={threads}
        rowKey={(t) => t.id}
        empty={{ icon: MessagesSquare, title: "No questions yet", description: "When a student asks about a lesson, the thread lands here." }}
        columns={[
          {
            key: "title", header: "Question",
            cell: (t) => (
              <span className="flex flex-col">
                <Link href={`/portal/mentor/doubts/${t.id}`} className="font-medium text-accent hover:underline">{t.title}</Link>
                <span className="line-clamp-1 text-xs font-normal text-muted">
                  {t.lastMessage ? `${t.lastMessage.role === "mentor" ? "You" : "Student"}: ${t.lastMessage.content}` : "No messages"}
                </span>
              </span>
            ),
          },
          {
            key: "student", header: "Student",
            cell: (t) => <span className="flex flex-col"><span>{t.student.firstName} {t.student.lastName}</span><span className="text-xs text-muted">{t.student.email}</span></span>,
          },
          { key: "course", header: "Course", hideOnMobile: true, cell: (t) => t.course?.code ?? "General" },
          { key: "updated", header: "Activity", hideOnMobile: true, cell: (t) => formatDateTime(t.lastMessageAt) },
          {
            key: "status", header: "Status",
            cell: (t) => <span className="flex items-center gap-2"><StatusBadge status={t.status} />{t.status === "OPEN" && <Badge variant="amber">Needs reply</Badge>}</span>,
          },
        ]}
      />
    </PortalPage>
  );
}
