import type { Metadata } from "next";
import { Milestone } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, PortalPage, Timeline } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { formatDateTime, formatMonthYear, labelize, monthKey, toDate } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { detailText, type TimelineItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Timeline" };

export default function TimelinePage() {
  return (
    <Deferred>
      <TimelineContent />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function TimelineContent() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown[]>("/api/student/timeline");

  const items: TimelineItem[] = result.ok
    ? rowsOf<TimelineItem>(result.data)
        .filter((item) => item?.occurredAt)
        .sort((a, b) => (toDate(b.occurredAt)?.getTime() ?? 0) - (toDate(a.occurredAt)?.getTime() ?? 0))
    : [];

  // Newest first, grouped by calendar month in the student's time zone.
  const months = new Map<string, TimelineItem[]>();
  for (const item of items) {
    const key = monthKey(item.occurredAt, timeZone) || "unknown";
    const group = months.get(key);
    if (group) group.push(item);
    else months.set(key, [item]);
  }

  return (
    <PortalPage title="Timeline" description="Your academic journey, month by month.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : items.length === 0 ? (
        <EmptyState icon={Milestone} title="Nothing on your timeline yet" description="Enrolments, grades, certificates and feedback are recorded here as they happen." />
      ) : (
        <div className="flex flex-col gap-6">
          {Array.from(months, ([month, events]) => (
            <Card key={month}>
              <CardHeader as="h2" title={month === "unknown" ? "Earlier" : formatMonthYear(events[0].occurredAt, timeZone)} />
              <CardBody>
                <Timeline
                  label={`Events in ${month === "unknown" ? "earlier months" : formatMonthYear(events[0].occurredAt, timeZone)}`}
                  items={events.map((event) => ({
                    title: event.title || (event.type ? labelize(event.type) : "Event"),
                    time: formatDateTime(event.occurredAt, timeZone),
                    description:
                      [event.type ? labelize(event.type) : null, event.description || detailText(event.metadata) || null]
                        .filter(Boolean)
                        .join(" · ") || undefined,
                    tone: event.type === "grade" || event.type === "certificate" ? "accent" : "muted",
                  }))}
                />
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </PortalPage>
  );
}
