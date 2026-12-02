import { toDate } from "./format";

export interface CalendarEvent {
  id: string;
  title?: string | null;
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
  status?: string | null;
  meetingUrl?: string | null;
  course?: { title?: string | null } | null;
  batch?: { name?: string | null } | null;
}

/** RFC 5545 text escaping. */
function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Fold long lines at 75 octets as the spec requires. */
function fold(line: string): string {
  if (line.length <= 73) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 73));
  rest = rest.slice(73);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 72)}`);
    rest = rest.slice(72);
  }
  return parts.join("\r\n");
}

function stamp(value: Date): string {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * A calendar file for a schedule. Cancelled sessions are left out: an event
 * that has been called off should not sit in someone's phone.
 */
export function sessionsToIcs(events: CalendarEvent[], options: { name: string }): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Zirah Academy//Schedule//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(options.name)}`,
  ];

  for (const event of events) {
    const start = toDate(event.startsAt);
    const end = toDate(event.endsAt) ?? (start ? new Date(start.getTime() + 60 * 60 * 1000) : null);
    if (!start || !end) continue;
    if ((event.status ?? "").toUpperCase() === "CANCELLED") continue;

    const title = event.title || event.course?.title || "Class";
    const description = [event.course?.title, event.batch?.name].filter(Boolean).join(" · ");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@zirahacademy`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${escapeText(title)}`,
      ...(description ? [`DESCRIPTION:${escapeText(description)}`] : []),
      ...(event.meetingUrl ? [`URL:${event.meetingUrl}`, "LOCATION:Online"] : []),
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n");
}

/** Hands the file to the browser; the schedule stays local, nothing is uploaded. */
export function downloadIcs(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
