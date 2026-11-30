import type { Metadata } from "next";
import { Milestone } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, PortalPage } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { dateAttributes, formatDateTime, formatMonthYear, labelize, monthKey, toDate } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { detailText, type TimelineItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Timeline" };

export default function TimelinePage() {
  return (
    <Deferred>
      <Timeline />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Timeline() {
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
                <ol className="relative flex flex-col gap-5 border-l border-line pl-5">
                  {events.map((event, index) => (
                    <li key={event.id ?? index} className="relative">
                      <span className="absolute top-1.5 -left-[26px] size-2.5 rounded-full border-2 border-white bg-red" aria-hidden />
                      <p className="font-medium text-ink">{event.title || (event.type ? labelize(event.type) : "Event")}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        <time {...dateAttributes(event.occurredAt)}>{formatDateTime(event.occurredAt, timeZone)}</time>
                        {event.type && <span> · {labelize(event.type)}</span>}
                      </p>
                      {(event.description || detailText(event.metadata)) && (
                        <p className="mt-1 text-sm text-ink-700">{event.description || detailText(event.metadata)}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </PortalPage>
  );
}
