import type { Metadata } from "next";
import { PortalPage } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { ScheduleBoard, type BatchOption, type BoardSession } from "@/components/portal/schedule-board";
import { load, sessionUser } from "@/lib/client/server";

export const metadata: Metadata = { title: "Schedule" };

export default function MentorSchedulePage() {
  return (
    <Deferred>
      <Schedule />
    </Deferred>
  );
}

// The session and the data are read inside the Suspense boundary set by `Deferred`.
async function Schedule() {
  const user = await sessionUser();
  const [sessions, batches] = await Promise.all([
    load<BoardSession[]>("/api/mentor/schedule"),
    load<BatchOption[]>("/api/mentor/batches"),
  ]);

  return (
    <PortalPage
      title="Schedule"
      description="Your classes from today onwards — schedule one, move it, or cancel it here."
    >
      {sessions.ok ? (
        <ScheduleBoard
          sessions={sessions.data}
          batches={batches.ok ? batches.data : []}
          canManage
          timeZone={user?.timezone ?? null}
        />
      ) : (
        <LoadError error={sessions.error} />
      )}
    </PortalPage>
  );
}
