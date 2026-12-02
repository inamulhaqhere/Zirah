import type { Metadata } from "next";
import { PortalPage } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { ScheduleBoard, type BoardSession } from "@/components/portal/schedule-board";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";

export const metadata: Metadata = { title: "Schedule" };

export default function SchedulePage() {
  return (
    <Deferred>
      <Schedule />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Schedule() {
  const user = await sessionUser();
  const result = await load<unknown[]>("/api/student/schedule");
  const sessions: BoardSession[] = result.ok ? rowsOf<BoardSession>(result.data) : [];

  return (
    <PortalPage title="Schedule" description="Your live classes, shown in the time zone set on your profile.">
      {result.ok ? <ScheduleBoard sessions={sessions} timeZone={user?.timezone ?? null} /> : <LoadError error={result.error} />}
    </PortalPage>
  );
}
