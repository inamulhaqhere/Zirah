import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { FilterTabs, ListToolbar, PortalPage, Badge } from "@/components/ui";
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

type Search = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

export default async function MentorDoubtsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [threads, params] = await Promise.all([apiGet<Thread[]>("/api/mentor/doubts"), searchParams]);
  const waiting = threads.filter((t) => t.status === "OPEN").length;

  const query = one(params.q);
  const tab = one(params.tab);
  const closed = threads.length - waiting;
  const needle = query.toLowerCase();
  const visible = threads.filter((t) => {
    if (tab === "open" && t.status !== "OPEN") return false;
    if (tab === "closed" && t.status === "OPEN") return false;
    if (!needle) return true;
    return (
      t.title.toLowerCase().includes(needle) ||
      `${t.student.firstName} ${t.student.lastName}`.toLowerCase().includes(needle) ||
      (t.course?.title ?? "").toLowerCase().includes(needle)
    );
  });
  const hrefFor = (patch: { q?: string; tab?: string }) => {
    const q = patch.q ?? (patch.tab !== undefined ? query : "");
    const t = patch.tab ?? tab;
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (t) search.set("tab", t);
    const suffix = search.toString();
    return `/portal/mentor/doubts${suffix ? `?${suffix}` : ""}`;
  };

  return (
    <PortalPage title="Doubts" description={waiting > 0 ? `${waiting} ${waiting === 1 ? "question is" : "questions are"} waiting for a reply.` : "Questions your students asked, newest first."}>
      <div className="flex flex-col gap-4">
        <FilterTabs
          label="Filter questions by state"
          active={tab}
          items={[
            { value: "", label: "All", count: threads.length },
            { value: "open", label: "Waiting", count: waiting },
            { value: "closed", label: "Answered", count: closed },
          ]}
          href={(value) => hrefFor({ tab: value })}
        />
        <ListToolbar
          action="/portal/mentor/doubts"
          query={query}
          placeholder="Search question, student or course"
          params={{ tab }}
          count={{ shown: visible.length, total: threads.length }}
          clearHref={hrefFor({ q: "" })}
        />
        <DataTable<Thread>
          caption="Student questions"
          rows={visible}
          zebra
          rowKey={(t) => t.id}
          empty={{
            icon: MessagesSquare,
            title: threads.length === 0 ? "No questions yet" : "Nothing matches",
            description:
              threads.length === 0
                ? "When a student asks about a lesson, the thread lands here."
                : "Try another word or switch back to All.",
          }}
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
      </div>
    </PortalPage>
  );
}
