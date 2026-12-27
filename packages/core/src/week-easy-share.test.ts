import { describe, expect, it } from "vitest";
import type { TimeInZones } from "./activity-analysis";
import { easyShareDrop, weeklyEasyShare } from "./week-easy-share";

const tz = (easy: number, other: number): TimeInZones => {
  const totalS = easy + other;
  const z = (code: string, seconds: number) => ({ code, seconds, share: totalS ? seconds / totalS : 0 });
  return { zones: [z("easy", easy), z("steady", other), z("threshold", 0), z("hard", 0)], totalS, outsideS: 0 };
};
const WEEKS = ["2026-11-02", "2026-11-09", "2026-11-16"];

describe("weeklyEasyShare (#2171)", () => {
  it("tydzień bez tętna albo z jednym biegiem z tętnem → null (nie 0)", () => {
    const out = weeklyEasyShare(WEEKS, [
      { date: "2026-11-03", zones: null },
      { date: "2026-11-05", zones: null },
      { date: "2026-11-10", zones: tz(3000, 600) },
    ]);
    expect(out).toEqual([null, null, null]);
  });

  it("tydzień mieszany: udział z czasu wszystkich biegów z tętnem, zaokrąglony do całego procentu", () => {
    const out = weeklyEasyShare(WEEKS, [
      { date: "2026-11-16", zones: tz(2000, 1000) },
      { date: "2026-11-18", zones: tz(1000, 0) },
      { date: "2026-11-20", zones: null },
    ]);
    // 3000 / 4000 = 75 %
    expect(out).toEqual([null, null, 75]);
    expect(weeklyEasyShare(["2026-11-16"], [{ date: "2026-11-16", zones: tz(2, 1) }, { date: "2026-11-17", zones: tz(0, 0.0001) }])).toEqual([67]);
  });
});

describe("easyShareDrop", () => {
  it("wyraźny spadek (≥ 10 pkt) ostatnich 3 skończonych tygodni względem pierwszych 3", () => {
    expect(easyShareDrop([85, 82, 84, 80, 75, 72, 70, 30])).toEqual({ fromPct: 84, toPct: 72 });
  });

  it("spadek poniżej progu albo wzrost → null; bieżący tydzień się nie liczy", () => {
    expect(easyShareDrop([80, 80, 80, 78, 75, 72, 72, 10])).toBeNull();
    expect(easyShareDrop([70, 70, 70, 75, 80, 85, 85, 85])).toBeNull();
  });

  it("za mało tygodni z wartością w grupie → null", () => {
    expect(easyShareDrop([85, null, null, 80, 60, 60, 60, 60])).toBeNull();
    expect(easyShareDrop([85, 85])).toBeNull();
  });
});
