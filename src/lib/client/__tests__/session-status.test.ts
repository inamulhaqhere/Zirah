import { describe, expect, it } from "vitest";
import { isPastSession, sessionDisplayStatus } from "@/lib/client/session-status";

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
