import { describe, expect, it } from "vitest";
import { dueState } from "../format";

const now = new Date("2026-03-02T09:00:00.000Z");
const inDays = (days: number, hours = 0) => new Date(now.getTime() + days * 86_400_000 + hours * 3_600_000);

describe("dueState", () => {
  it("counts a deadline five hours out in hours", () => {
    expect(dueState(inDays(0, 5), now)).toEqual({ label: "Due in 5h", tone: "soon" });
  });

  it("counts 20 hours out as due today", () => {
    expect(dueState(inDays(0, 20), now)).toEqual({ label: "Due today", tone: "soon" });
  });

  it("names a deadline three days out", () => {
    expect(dueState(inDays(3), now)).toEqual({ label: "Due in 3d", tone: "soon" });
  });

  it("treats a week out as later", () => {
    expect(dueState(inDays(7), now)).toEqual({ label: "Due in 7d", tone: "later" });
  });

  it("reports a missed deadline with how far past it is", () => {
    expect(dueState(inDays(-2), now)).toEqual({ label: "Overdue by 2d", tone: "overdue" });
  });

  it("returns nothing for a missing date", () => {
    expect(dueState(null, now)).toBeNull();
  });
});
