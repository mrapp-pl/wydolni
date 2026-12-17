import { describe, expect, it } from "vitest";
import { tomorrowPreview, type PreviewPlanDay } from "./plan-tomorrow";

const d = (day: string, status: PreviewPlanDay["status"] = "planned", id = day): PreviewPlanDay & { id: string } => ({ id, day, status });
const TODAY = "2026-12-16";

describe("tomorrowPreview (#2196)", () => {
  const plan = [d(TODAY, "done"), d("2026-12-17"), d("2026-12-19")];

  it("before 18:00 Warsaw time → nothing, from 18:00 → tomorrow's session", () => {
    expect(tomorrowPreview(plan, TODAY, 17)).toBeNull();
    expect(tomorrowPreview(plan, TODAY, null)).toBeNull();
    expect(tomorrowPreview(plan, TODAY, 18)).toEqual({ kind: "session", day: "2026-12-17", sessions: [plan[1]] });
  });

  it("today's session not done yet → nothing; changed or skipped today counts as finished", () => {
    expect(tomorrowPreview([d(TODAY), d("2026-12-17")], TODAY, 20)).toBeNull();
    expect(tomorrowPreview([d(TODAY, "changed"), d("2026-12-17")], TODAY, 20)?.kind).toBe("session");
    expect(tomorrowPreview([d(TODAY, "skipped"), d("2026-12-17")], TODAY, 20)?.kind).toBe("session");
  });

  it("no session today (rest day) still looks ahead", () => {
    expect(tomorrowPreview([d("2026-12-17")], TODAY, 21)?.kind).toBe("session");
  });

  it("no plan → nothing", () => {
    expect(tomorrowPreview([], TODAY, 21)).toBeNull();
  });

  it("rest day tomorrow inside the plan; a skipped day tomorrow reads as rest", () => {
    expect(tomorrowPreview([d(TODAY, "done"), d("2026-12-18")], TODAY, 19)).toEqual({ kind: "rest", day: "2026-12-17" });
    expect(tomorrowPreview([d("2026-12-17", "skipped"), d("2026-12-20")], TODAY, 19)?.kind).toBe("rest");
  });

  it("today is the plan's last day → nothing (no 'rest' after the plan ends)", () => {
    expect(tomorrowPreview([d("2026-12-14", "done"), d(TODAY, "done")], TODAY, 22)).toBeNull();
  });

  it("two sessions tomorrow are both returned in order; the month and year boundary uses the calendar", () => {
    const two = [d("2026-12-17", "planned", "a"), d("2026-12-17", "planned", "b")];
    expect(tomorrowPreview(two, TODAY, 18)?.kind === "session" && tomorrowPreview(two, TODAY, 18)).toMatchObject({ sessions: [{ id: "a" }, { id: "b" }] });
    expect(tomorrowPreview([d("2027-01-01")], "2026-12-31", 18)).toMatchObject({ kind: "session", day: "2027-01-01" });
  });
});
