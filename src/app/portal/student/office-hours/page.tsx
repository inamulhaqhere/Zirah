import type { Metadata } from "next";
import { CalendarClock, Clock } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge, StatCard, EmptyState } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { ActionButton } from "@/components/portal/actions";
import { dateAttributes, formatDateTime, formatTime, toDate } from "@/lib/client/format";
import { rowsOf } from "@/lib/client/api";
import { load, sessionUser } from "@/lib/client/server";

export const metadata: Metadata = { title: "Office hours" };

type Slot = {
  id: string; startsAt: string; endsAt: string; mode: string; location: string | null;
  capacity: number; booked: number; full: boolean;
  mentor: { id: string; firstName: string; lastName: string };
  course: { id: string; title: string; code: string } | null;
  myBooking: { id: string; status: string } | null;
};

export default function OfficeHoursPage() {
  return (
    <Deferred>
      <OfficeHours />
    </Deferred>
  );
}

async function OfficeHours() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown>("/api/student/office-hours");
  const slots: Slot[] = result.ok
    ? rowsOf<Slot>(result.data).sort((a, b) => (toDate(a.startsAt)?.getTime() ?? 0) - (toDate(b.startsAt)?.getTime() ?? 0))
    : [];
  const mine = slots.filter((s) => s.myBooking?.status === "BOOKED");

  return (
    <PortalPage title="Office hours" description="Book a short 1-to-1 with your mentor. Bookings are free and can be cancelled any time before the slot.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Open slots" value={slots.length} icon={CalendarClock} />
            <StatCard label="Your bookings" value={mine.length} hint={mine.length ? "Shown first below." : "Book a slot to ask for help face to face."} />
            <StatCard label="Seats per slot" value={slots[0]?.capacity ?? "—"} hint="Mentors cap each slot so everyone gets time." />
          </div>

          {slots.length === 0 ? (
            <EmptyState icon={Clock} title="No office hours open right now" description="Your mentors publish slots here. Check back after your next class." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {slots.map((slot) => {
                const booked = slot.myBooking?.status === "BOOKED";
                return (
                  <Card key={slot.id} className={booked ? "border-accent/40" : undefined}>
                    <CardHeader
                      title={<time {...dateAttributes(slot.startsAt)}>{formatDateTime(slot.startsAt, timeZone)}</time>}
                      description={`${formatTime(slot.startsAt, timeZone)}–${formatTime(slot.endsAt, timeZone)} · ${slot.mode === "ONLINE" ? "Online" : slot.location || "On campus"}`}
                      actions={booked ? <Badge variant="green">Booked</Badge> : slot.full ? <Badge variant="amber">Full</Badge> : null}
                    />
                    <CardBody>
                      <p className="text-sm font-medium text-ink">{slot.mentor.firstName} {slot.mentor.lastName}</p>
                      <p className="text-sm text-muted">{slot.course ? `${slot.course.code} · ${slot.course.title}` : "General session"}</p>
                      <p className="mt-2 text-xs text-muted">{slot.booked} of {slot.capacity} seats taken</p>
                      <div className="mt-4">
                        {booked ? (
                          <ActionButton path={`/api/student/office-hours/${slot.id}/book`} method="DELETE" label="Cancel booking" variant="outline" confirm="Cancel your place in this office hour?" />
                        ) : slot.full ? (
                          <p className="text-xs text-muted">This slot is full. Try another one.</p>
                        ) : (
                          <ActionButton path={`/api/student/office-hours/${slot.id}/book`} method="POST" body={{}} label="Book a seat" />
                        )}
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </PortalPage>
  );
}
