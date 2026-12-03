import type { Metadata } from "next";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, ButtonLink } from "@/components/ui";
import { StatusBadge } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatDateTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Thread" };

type Message = { id: string; role: string; content: string; createdAt: string; author: { id: string; firstName: string; lastName: string } | null };
type Thread = {
  id: string; title: string; status: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  course: { id: string; title: string; code: string } | null;
  messages: Message[];
};

export default async function MentorDoubtThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const thread = await apiGet<Thread>(`/api/mentor/doubts/${id}`);
  const closed = thread.status === "CLOSED";

  return (
    <PortalPage
      title={thread.title}
      description={`${thread.student.firstName} ${thread.student.lastName}${thread.course ? ` · ${thread.course.code}` : ""}`}
      actions={
        <span className="flex flex-wrap gap-2">
          <ButtonLink href={`/portal/mentor/students/${thread.student.id}`} variant="ghost" size="sm"><ExternalLink className="size-4" aria-hidden />Student</ButtonLink>
          <ButtonLink href="/portal/mentor/doubts" variant="ghost" size="sm"><ArrowLeft className="size-4" aria-hidden />All doubts</ButtonLink>
        </span>
      }
    >
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="Conversation" actions={<StatusBadge status={thread.status} />} />
          <CardBody>
            <ol className="flex flex-col gap-4">
              {thread.messages.map((message) => {
                const mine = message.role === "mentor";
                return (
                  <li key={message.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                    <div className={`max-w-[85%] rounded-card border px-4 py-3 ${mine ? "border-accent/25 bg-accent-soft" : "border-line bg-surface"}`}>
                      <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                        {mine ? "You" : `${message.author?.firstName ?? thread.student.firstName} ${message.author?.lastName ?? thread.student.lastName}`}
                        <span className="ml-2 font-normal normal-case">· {formatDateTime(message.createdAt)}</span>
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{message.content}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </CardBody>
        </Card>

        {closed ? (
          <Card><CardBody><p className="text-sm text-muted">This thread is closed.</p></CardBody></Card>
        ) : (
          <Card>
            <CardHeader title="Reply" description="Answers are saved in the thread and the student is notified in their portal." />
            <CardBody>
              <JsonForm
                path={`/api/mentor/doubts/${id}/messages`}
                submitLabel="Send answer"
                fields={[{ name: "content", label: "Your answer", type: "textarea", required: true }]}
              />
              <div className="mt-4 border-t border-line pt-4">
                <ActionButton path={`/api/mentor/doubts/${id}/close`} method="POST" label="Close thread" variant="secondary" size="sm" confirm="Close this thread? The student can still read it but not reply." />
              </div>
            </CardBody>
          </Card>
        )}
      </div>
    </PortalPage>
  );
}
