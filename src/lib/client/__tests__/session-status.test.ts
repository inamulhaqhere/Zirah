import { describe, expect, it } from "vitest";
import { isPastSession, sessionDisplayStatus } from "@/lib/client/session-status";
import { buildStudentChrome, termLabel } from "@/lib/client/student-chrome";

const AT = (iso: string) => new Date(iso).getTime();
const session = (status: string, startsAt: string, endsAt?: string) => ({ status, startsAt, endsAt });

describe("sessionDisplayStatus", () => {
  const now = AT("2026-12-02T12:00:00Z");

  it("keeps a cancelled class cancelled even when it is still ahead", () => {
    expect(sessionDisplayStatus(session("CANCELLED", "2026-12-05T09:00:00Z", "2026-12-05T10:00:00Z"), now)).toBe("CANCELLED");
  });

  it("reads a stale SCHEDULED class in the past as ended", () => {
    expect(sessionDisplayStatus(session("SCHEDULED", "2026-11-25T09:00:00Z", "2026-11-25T10:00:00Z"), now)).toBe("ENDED");
  });

  it("keeps an explicitly ended class ended", () => {
    expect(sessionDisplayStatus(session("ENDED", "2026-12-04T10:00:00Z", "2026-12-04T11:00:00Z"), now)).toBe("ENDED");
  });

  it("is LIVE between start and end", () => {
    expect(sessionDisplayStatus(session("SCHEDULED", "2026-12-02T11:30:00Z", "2026-12-02T12:30:00Z"), now)).toBe("LIVE");
  });

  it("treats the end instant as ended", () => {
    expect(sessionDisplayStatus(session("LIVE", "2026-12-02T11:00:00Z", "2026-12-02T12:00:00Z"), now)).toBe("ENDED");
  });

  it("assumes one hour when no end time is stored", () => {
    expect(sessionDisplayStatus(session("SCHEDULED", "2026-12-02T11:30:00Z"), now)).toBe("LIVE");
    expect(sessionDisplayStatus(session("SCHEDULED", "2026-12-02T10:30:00Z"), now)).toBe("ENDED");
  });
});

describe("isPastSession", () => {
  it("is false while the class is running", () => {
    expect(isPastSession(session("LIVE", "2026-12-02T11:30:00Z", "2026-12-02T12:30:00Z"), AT("2026-12-02T12:00:00Z"))).toBe(false);
  });

  it("is true once the class is over", () => {
    expect(isPastSession(session("SCHEDULED", "2026-11-25T09:00:00Z", "2026-11-25T10:00:00Z"), AT("2026-12-02T12:00:00Z"))).toBe(true);
  });
});

describe("student chrome", () => {
  const overview = {
    pendingAssignments: 2,
    alerts: [{ id: "a1" }],
    enrollments: [
      { courseId: "c1", status: "ACTIVE", paymentStatus: "PAID", batch: { code: "DEMO-NAT-2027-A" } },
      { courseId: "c2", status: "COMPLETED", paymentStatus: "PENDING", batch: { code: "OLD" } },
    ],
    upcomingSessions: [{ id: "s1", startsAt: "2026-12-09T18:00:00Z" }],
  };

  it("reads the term from the calendar and the cohort from the live batch", () => {
    expect(termLabel(new Date("2026-12-02T12:00:00Z"))).toBe("Autumn term 2027");
    expect(termLabel(new Date("2026-03-02T12:00:00Z"))).toBe("Spring term 2026");
    const chrome = buildStudentChrome(overview as never, new Date("2026-12-02T12:00:00Z"));
    expect(chrome.context).toBe("Autumn term 2027 · DEMO-NAT-2027-A");
    expect(chrome.nextSession?.id).toBe("s1");
  });

  it("counts only what a student can act on, and leaves zero counts off the rail", () => {
    const chrome = buildStudentChrome(overview as never, new Date("2026-12-02T12:00:00Z"));
    expect(chrome.badges).toEqual({ "/portal/student/assignments": 2, "/portal/student/feedback": 1 });

    const quiet = buildStudentChrome(
      { pendingAssignments: 0, alerts: [], enrollments: [{ courseId: "c1", status: "ACTIVE", paymentStatus: "PENDING" }], upcomingSessions: [] } as never,
      new Date("2026-12-02T12:00:00Z"),
    );
    expect(quiet.badges).toEqual({ "/portal/student/payments": 1 });
    expect(quiet.context).toBe("Autumn term 2027");
  });
});

describe("student chrome", () => {
  const overview = {
    pendingAssignments: 2,
    alerts: [{ id: "a1" }],
    enrollments: [
      { courseId: "c1", status: "ACTIVE", paymentStatus: "PAID", batch: { code: "DEMO-NAT-2027-A" } },
      { courseId: "c2", status: "COMPLETED", paymentStatus: "PENDING", batch: { code: "OLD" } },
    ],
    upcomingSessions: [{ id: "s1", startsAt: "2026-12-09T18:00:00Z" }],
  };

  it("reads the term from the calendar and the cohort from the live batch", () => {
    expect(termLabel(new Date("2026-12-02T12:00:00Z"))).toBe("Autumn term 2027");
    expect(termLabel(new Date("2026-03-02T12:00:00Z"))).toBe("Spring term 2026");
    const chrome = buildStudentChrome(overview as never, new Date("2026-12-02T12:00:00Z"));
    expect(chrome.context).toBe("Autumn term 2027 · DEMO-NAT-2027-A");
    expect(chrome.nextSession?.id).toBe("s1");
  });

  it("counts only what a student can act on, and leaves zero counts off the rail", () => {
    const chrome = buildStudentChrome(overview as never, new Date("2026-12-02T12:00:00Z"));
    expect(chrome.badges).toEqual({ "/portal/student/assignments": 2, "/portal/student/feedback": 1 });

    const quiet = buildStudentChrome(
      { pendingAssignments: 0, alerts: [], enrollments: [{ courseId: "c1", status: "ACTIVE", paymentStatus: "PENDING" }], upcomingSessions: [] } as never,
      new Date("2026-12-02T12:00:00Z"),
    );
    expect(quiet.badges).toEqual({ "/portal/student/payments": 1 });
    expect(quiet.context).toBe("Autumn term 2027");
  });
});
