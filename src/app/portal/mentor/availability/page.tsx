import type { Metadata } from "next";
import { Clock } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader } from "@/components/ui";
import { DataTable } from "@/components/portal";
import { ActionButton, JsonForm } from "@/components/portal/actions";
import { apiGet } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Availability" };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const minutes = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

type Slot = { id: string; dayOfWeek: number; startMinute: number; endMinute: number; timezone: string };
type Booking = { id: string; status: string; note: string | null; student: { id: string; firstName: string; lastName: string; email: string } };
type OfficeHour = { id: string; startsAt: string; endsAt: string; status: string; mode: string; location: string | null; capacity: number; course: { title: string } | null; batch: { name: string } | null; bookings: Booking[] };

export default async function MentorAvailabilityPage() {
  const [slots, officeHours] = await Promise.all([
    apiGet<Slot[]>("/api/mentor/availability"),
    apiGet<OfficeHour[]>("/api/mentor/office-hours"),
  ]);
  return (
    <PortalPage title="Availability" description="Your weekly teaching windows and office hours.">
      <Card className="mb-6">
        <CardHeader title="Add a weekly window" />
        <CardBody>
          <JsonForm
            path="/api/mentor/availability"
            submitLabel="Add window"
            fields={[
              { name: "dayOfWeek", label: "Day", type: "select", required: true, options: DAYS.map((label, value) => ({ value: String(value), label })) },
              { name: "startMinute", label: "Starts (HH:MM)", required: true, help: "Minutes from midnight, e.g. 540 for 09:00." },
              { name: "endMinute", label: "Ends (HH:MM)", required: true, help: "Minutes from midnight, e.g. 720 for 12:00." },
              { name: "effectiveFrom", label: "Effective from", type: "datetime", required: true },
              { name: "effectiveTo", label: "Effective to", type: "datetime" },
              { name: "timezone", label: "Time zone", defaultValue: "Asia/Karachi" },
            ]}
          />
        </CardBody>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Weekly windows" />
        <CardBody>
          <DataTable<Slot>
            caption="Weekly availability"
            rows={slots}
            rowKey={(s) => s.id}
            empty={{ icon: Clock, title: "No availability set", description: "Add a window so managers can schedule your classes." }}
            columns={[
              { key: "day", header: "Day", cell: (s) => DAYS[s.dayOfWeek] ?? s.dayOfWeek },
              { key: "time", header: "Window", cell: (s) => `${minutes(s.startMinute)} – ${minutes(s.endMinute)}` },
              { key: "tz", header: "Time zone", hideOnMobile: true, cell: (s) => s.timezone },
              { key: "remove", header: "", cell: (s) => <ActionButton path={`/api/mentor/availability/${s.id}`} method="DELETE" label="Remove" size="sm" variant="outline" /> },
            ]}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Office hours" description="Bookable slots for students." />
        <CardBody>
          <DataTable<OfficeHour>
            caption="Office hours"
            rows={officeHours}
            rowKey={(o) => o.id}
            empty={{ title: "No office hours" }}
            columns={[
              { key: "when", header: "When", cell: (o) => <span className="font-medium text-ink">{formatDate(o.startsAt)}<span className="block text-xs font-normal text-muted">{formatTime(o.startsAt)} – {formatTime(o.endsAt)}</span></span> },
              { key: "where", header: "Where", cell: (o) => o.location || o.mode },
              { key: "course", header: "Course", hideOnMobile: true, cell: (o) => o.course?.title ?? o.batch?.name ?? "—" },
              { key: "status", header: "Status", cell: (o) => o.status },
              {
                key: "bookings", header: "Booked",
                cell: (o) => (o.bookings.length === 0 ? <span className="text-xs text-muted">No seats taken</span> : (
                  <span className="flex flex-col gap-1">
                    <span className="text-xs text-muted">{o.bookings.filter((b) => b.status === "BOOKED").length} of {o.capacity} seats</span>
                    {o.bookings.map((b) => (
                      <span key={b.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className={b.status === "CANCELLED" ? "text-muted line-through" : "text-ink"}>{b.student.firstName} {b.student.lastName}</span>
                        {b.status === "BOOKED" && (
                          <ActionButton path={`/api/mentor/office-hours/bookings/${b.id}`} method="POST" body={{ status: "ATTENDED" }} label="Attended" size="sm" variant="ghost" />
                        )}
                        {b.status === "BOOKED" && (
                          <ActionButton path={`/api/mentor/office-hours/bookings/${b.id}`} method="POST" body={{ status: "CANCELLED" }} label="Cancel" size="sm" variant="ghost" confirm={`Cancel ${b.student.firstName}'s seat?`} />
                        )}
                      </span>
                    ))}
                  </span>
                )),
              },
              { key: "cancel", header: "", cell: (o) => (o.status === "SCHEDULED" ? <ActionButton path={`/api/mentor/office-hours/${o.id}/cancel`} method="POST" body={{}} label="Cancel" size="sm" variant="outline" /> : null) },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}
