import { describe, expect, it } from "vitest";
import { createScopedT, createScopedTp } from "./scoped-client";
import { pickMessages } from "./scoped";
import { t, tp } from "./index";

describe("pickMessages + createScopedT", () => {
  it("daje te same teksty co globalne t() dla wybranych prefiksów", () => {
    const st = createScopedT(pickMessages(["badge", "plany.resolution"]));
    expect(st("badge.copy")).toBe(t("badge.copy"));
    expect(st("plany.resolution.summaryOk", { weeks: "3 tygodnie", km: "10" })).toBe(t("plany.resolution.summaryOk", { weeks: "3 tygodnie", km: "10" }));
  });
  it("scoped tp() agrees with the global tp() for plan weeks", () => {
    const stp = createScopedTp(pickMessages(["plany.resolution"]));
    for (const n of [1, 2, 5, 12, 22, 24]) {
      expect(stp("plany.resolution.weeks", n)).toBe(tp("plany.resolution.weeks", n));
    }
  });
  it("plan-week plurals read grammatically (1, 2, 5, 22, 24)", () => {
    const words = [1, 2, 5, 22, 24].map((n) => tp("plany.resolution.weeks", n));
    expect(words).toEqual(["1 tydzień", "2 tygodnie", "5 tygodni", "22 tygodnie", "24 tygodnie"]);
  });
  it("plan summaries use plural forms", () => {
    expect(tp("plany.goal.summary", 1, { events: 4 })).toBe("Gotowe: 1 tydzień, 4 wpisów w kalendarzu (do dnia startu)");
    expect(tp("plany.common.factWeeksValue", 22)).toBe("22 tygodnie");
    expect(tp("plany.hub.planLead", 2)).toContain("2 tygodnie");
  });
  it("week recap and goal day summaries pluralise the denominator", () => {
    expect([1, 2, 5, 12, 22].map((n) => tp("dashboard.lastWeek.sessions", n, { done: 1 }))).toEqual([
      "1 z 1 treningu",
      "1 z 2 treningów",
      "1 z 5 treningów",
      "1 z 12 treningów",
      "1 z 22 treningów",
    ]);
    expect([1, 2, 5, 12, 22].map((n) => tp("goals.simple.daysHit", n, { hit: 1 }))).toEqual([
      "1 z 1 dnia z celem",
      "1 z 2 dni z celem",
      "1 z 5 dni z celem",
      "1 z 12 dni z celem",
      "1 z 22 dni z celem",
    ]);
  });
  it("zwraca tylko wybrane poddrzewa", () => {
    expect(Object.keys(pickMessages(["badge"]))).toEqual(["badge"]);
    expect(createScopedT(pickMessages(["badge"]))("nav.today")).toBe("nav.today");
  });
  it("rzuca na nieistniejącym prefiksie", () => {
    expect(() => pickMessages(["nie.ma.takiego"])).toThrow();
  });
});
