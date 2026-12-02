import { describe, expect, it } from "vitest";
import { sessionsToIcs } from "../calendar";

const start = "2026-03-02T10:00:00.000Z";
const end = "2026-03-02T11:30:00.000Z";

function event(overrides: Record<string, unknown> = {}) {
  return {
    id: "ses_1",
    title: "Algebra, week 3; limits",
    startsAt: start,
    endsAt: end,
    status: "SCHEDULED",
    meetingUrl: "https://meet.example.com/abc",
    ...overrides,
  };
}

describe("sessionsToIcs", () => {
  it("writes one VEVENT per scheduled session with UTC stamps", () => {
    const ics = sessionsToIcs([event()] as never, { name: "My class schedule" });
    const events = ics.match(/BEGIN:VEVENT/g) ?? [];
    expect(events).toHaveLength(1);
    expect(ics).toContain("DTSTART:20260302T100000Z");
    expect(ics).toContain("DTEND:20260302T113000Z");
    expect(ics).toContain("X-WR-CALNAME:My class schedule");
    expect(ics.endsWith("END:VCALENDAR")).toBe(true);
  });

  it("escapes commas and semicolons in the summary", () => {
    const ics = sessionsToIcs([event()] as never, { name: "Schedule" });
    expect(ics).toContain("SUMMARY:Algebra\\, week 3\\; limits");
  });

  it("leaves cancelled sessions out of the file", () => {
    const ics = sessionsToIcs([event({ status: "CANCELLED" }), event({ id: "ses_2" })] as never, { name: "Schedule" });
    expect(ics.match(/BEGIN:VEVENT/g) ?? []).toHaveLength(1);
    expect(ics).not.toContain("UID:ses_1@zirahacademy");
    expect(ics).toContain("UID:ses_2@zirahacademy");
  });

  it("defaults a missing end to one hour after the start", () => {
    const ics = sessionsToIcs([event({ endsAt: null })] as never, { name: "Schedule" });
    expect(ics).toContain("DTEND:20260302T110000Z");
  });

  it("keeps every line within the 75-octet limit", () => {
    const longTitle = "x".repeat(300);
    const ics = sessionsToIcs([event({ title: longTitle })] as never, { name: "Schedule" });
    for (const line of ics.split("\r\n")) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
    // Unfolding restores the full title: continued lines start with a space.
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain(`SUMMARY:${longTitle}`);
  });

  it("skips a session with no start time instead of writing an empty event", () => {
    const ics = sessionsToIcs([event({ startsAt: null, endsAt: null })] as never, { name: "Schedule" });
    expect(ics).not.toContain("BEGIN:VEVENT");
  });
});
