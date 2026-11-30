import { Video } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { joinableSession, type SessionItem } from "@/lib/client/student";

/** "Join class" while the session is live or scheduled with a link; otherwise an explicit note. */
export function JoinSessionLink({ session }: { session: Pick<SessionItem, "status" | "meetingUrl"> }) {
  const join = joinableSession(session);
  if (join.open && join.url) {
    return (
      <ButtonLink href={join.url} size="sm" newTab leftIcon={<Video />} rel="noopener noreferrer">
        Join class
      </ButtonLink>
    );
  }
  return <span className="text-sm text-muted">Link not yet available</span>;
}
