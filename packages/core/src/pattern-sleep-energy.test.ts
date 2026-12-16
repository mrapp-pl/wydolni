import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { sleepVsEnergy } from "./correlate";
import { patternsCard, type PatternDay } from "./patterns-card";

const START = "2026-09-01";
const sleepOf = (i: number) => 6 + ((i * 7) % 5) * 0.5; // 6..8 h, non-monotone order

/** `count` days with sleep; energy follows sleep (linked), is unrelated (flat), or is missing on odd days. */
function days(count: number, energy: "linked" | "flat" | "gaps"): PatternDay[] {
  return Array.from({ length: count }, (_, i) => {
    const sleepHours = sleepOf(i);
    const linked = Math.round(1 + (sleepHours - 6) * 2); // 6 h → 1, 8 h → 5
    const value = energy === "flat" ? 1 + (Math.floor(i / 5) % 5) : energy === "gaps" && i % 2 === 1 ? null : linked;
    return { day: addDays(START, i), sleepHours, energy: value };
  });
}
const sleepEnergyItem = (d: PatternDay[]) => patternsCard(d, []).find((p) => p.kind === "sleepEnergy")!;

describe("sleepVsEnergy (#2148)", () => {
  it("pairs sleep and energy from the same day's entry; missing or invalid values do not pair", () => {
    const pairs = sleepVsEnergy([
      { day: "2026-09-02", sleepHours: 7.25, energy: 4 },
      { day: "2026-09-01", sleepHours: 6, energy: 2 },
      { day: "2026-09-03", sleepHours: 8, energy: null },
      { day: "2026-09-04", sleepHours: null, energy: 3 },
      { day: "2026-09-05", sleepHours: 7, energy: 0 },
      { day: "2026-09-06", sleepHours: 0, energy: 3 },
    ]);
    expect(pairs).toEqual([
      { day: "2026-09-01", x: 6, y: 2 },
      { day: "2026-09-02", x: 7.3, y: 4 },
    ]);
  });
});

describe("patternsCard: sleepEnergy", () => {
  it("insufficient pairs → 'insufficient' with the counts", () => {
    expect(sleepEnergyItem(days(10, "linked"))).toMatchObject({ kind: "sleepEnergy", state: "insufficient", n: 10, minPairs: 21 });
  });

  it("no effect → 'none' without a direction", () => {
    expect(sleepEnergyItem(days(60, "flat"))).toMatchObject({ state: "none", direction: "none", strength: null });
  });

  it("clear positive relation → shown, positive (shorter nights, lower energy)", () => {
    expect(sleepEnergyItem(days(60, "linked"))).toMatchObject({ state: "shown", direction: "positive", strength: "strong", n: 60 });
  });

  it("days without energy are ignored, not counted as zero", () => {
    const item = sleepEnergyItem(days(60, "gaps"));
    expect(item.n).toBe(30);
    expect(item).toMatchObject({ state: "shown", direction: "positive" });
  });

  it("keeps the two existing kinds first, in the same order", () => {
    expect(patternsCard(days(5, "linked"), []).map((p) => p.kind)).toEqual(["sleepPace", "intakeWeight", "sleepEnergy"]);
  });
});
