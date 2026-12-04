import type { Metadata } from "next";
import { Milestone } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, FilterTabs, PortalPage, Timeline } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { formatDateTime, formatMonthYear, labelize, monthKey, toDate } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";
import { detailText, type TimelineItem } from "@/lib/client/student";

export const metadata: Metadata = { title: "Timeline" };

export default function TimelinePage({ searchParams }: { searchParams?: Promise<{ type?: string }> }) {
  return (
    <Deferred>
      <TimelineContent searchParams={searchParams} />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function TimelineContent({ searchParams }: { searchParams?: Promise<{ type?: string }> }) {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const [result, params] = await Promise.all([
    load<unknown[]>("/api/student/timeline"),
    searchParams ?? Promise.resolve({} as { type?: string }),
  ]);

  const allItems: TimelineItem[] = result.ok
    ? rowsOf<TimelineItem>(result.data)
        .filter((item) => item?.occurredAt)
        .sort((a, b) => (toDate(b.occurredAt)?.getTime() ?? 0) - (toDate(a.occurredAt)?.getTime() ?? 0))
    : [];

  const typeFilter = params?.type ?? "";
  const items = typeFilter ? allItems.filter((item) => item.type === typeFilter) : allItems;

  // The types that actually appear, newest-heavy first, so the filters never
  // offer an empty tab.
  const types = Array.from(new Set(allItems.map((item) => item.type).filter(Boolean) as string[])).sort();

  // Newest first, grouped by calendar month in the student's time zone.
  const months = new Map<string, TimelineItem[]>();
  for (const item of items) {
    const key = monthKey(item.occurredAt, timeZone) || "unknown";
    const group = months.get(key);
    if (group) group.push(item);
    else months.set(key, [item]);
  }

  return (
    <PortalPage
      title="Timeline"
      description="Your academic journey, month by month."
      meta={
        allItems.length > 0 ? (
          <span className="rounded-full bg-ink-100 px-2 py-0.5 font-semibold text-ink-600 tabular-nums">{allItems.length} events</span>
        ) : undefined
      }
    >
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : allItems.length === 0 ? (
        <EmptyState icon={Milestone} title="Nothing on your timeline yet" description="Enrolments, grades, certificates and feedback are recorded here as they happen." />
      ) : (
        <div className="flex flex-col gap-6">
          {types.length > 1 && (
            <FilterTabs
              label="Filter timeline by event type"
              active={typeFilter}
              href={(value) => (value ? `/portal/student/timeline?type=${encodeURIComponent(value)}` : "/portal/student/timeline")}
              items={[
                { value: "", label: "All events", count: allItems.length },
                ...types.map((type) => ({
                  value: type,
                  label: labelize(type),
                  count: allItems.filter((item) => item.type === type).length,
                })),
              ]}
            />
          )}
          {items.length === 0 ? (
            <EmptyState icon={Milestone} title="No events of this kind yet" description="Switch back to All events to see the rest of your journey." />
          ) : (
            Array.from(months, ([month, events]) => (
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
            ))
          )}
        </div>
      )}
    </PortalPage>
  );
}
