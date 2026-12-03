import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessagesSquare } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge, ButtonLink } from "@/components/ui";
import { Deferred, LoadError, StatusBadge } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { load } from "@/lib/client/server";
import { formatDateTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Thread" };

type Message = {
  id: string; role: string; content: string; createdAt: string;
  author: { id: string; firstName: string; lastName: string } | null;
};

type Thread = {
  id: string; title: string; status: string; createdAt: string;
  course: { id: string; title: string; code: string } | null;
  mentor: { id: string; firstName: string; lastName: string } | null;
  messages: Message[];
};

export default async function DoubtThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Deferred>
      <Thread id={id} />
    </Deferred>
  );
}

async function Thread({ id }: { id: string }) {
  const result = await load<Thread>(`/api/student/doubts/${id}`);

  if (!result.ok) {
    return (
      <PortalPage title="Thread">
        <LoadError error={result.error} />
        <div className="mt-4"><ButtonLink href="/portal/student/doubts" variant="secondary">Back to doubts</ButtonLink></div>
      </PortalPage>
    );
  }

  const thread = result.data;
  const closed = thread.status === "CLOSED";

  return (
    <PortalPage
      title={thread.title}
      description={[thread.course?.code, thread.mentor ? `with ${thread.mentor.firstName} ${thread.mentor.lastName}` : "waiting for a mentor"].filter(Boolean).join(" · ")}
      actions={<ButtonLink href="/portal/student/doubts" variant="ghost" size="sm"><ArrowLeft className="size-4" aria-hidden />All doubts</ButtonLink>}
    >
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader
            title="Conversation"
            actions={<span className="flex items-center gap-2"><StatusBadge status={thread.status} />{closed && <Badge>Closed</Badge>}</span>}
          />
          <CardBody>
            <ol className="flex flex-col gap-4">
              {thread.messages.map((message) => {
                const mine = message.role === "student";
                return (
                  <li key={message.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                    <div className={`max-w-[85%] rounded-card border px-4 py-3 ${mine ? "border-accent/25 bg-accent-soft" : "border-line bg-surface"}`}>
                      <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                        {mine ? "You" : message.author ? `${message.author.firstName} ${message.author.lastName}` : "Mentor"}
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
          <Card><CardBody><p className="text-sm text-muted">This thread is closed. Start a new question from the doubts page if you need more help.</p></CardBody></Card>
        ) : (
          <Card>
            <CardHeader title="Reply" description="Add more detail or a follow-up question." />
            <CardBody>
              <JsonForm
                path={`/api/student/doubts/${id}/messages`}
                submitLabel="Send reply"
                fields={[{ name: "content", label: "Your message", type: "textarea", required: true }]}
              />
              <div className="mt-4 border-t border-line pt-4">
                <ActionButton path={`/api/student/doubts/${id}/close`} method="POST" label="Mark as resolved" variant="secondary" size="sm" confirm="Close this thread? You can still read it later." />
              </div>
            </CardBody>
          </Card>
        )}
      </div>
    </PortalPage>
  );
}
