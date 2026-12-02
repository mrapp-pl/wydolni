import { describe, expect, it } from "vitest";
import { splitStrategyTable } from "./split-strategy";

describe("splitStrategyTable", () => {
  it("10 km in 50:00: even 5:00/5:00, negative 5:06/4:54, positive 4:54/5:06, same finish", () => {
    const [even, neg, pos] = splitStrategyTable(10, 3000);
    expect([even!.firstPace, even!.secondPace, even!.halfTime]).toEqual(["5:00", "5:00", "25:00"]);
    expect([neg!.firstPace, neg!.secondPace, neg!.halfTime]).toEqual(["5:06", "4:54", "25:30"]);
    expect([pos!.firstPace, pos!.secondPace, pos!.halfTime]).toEqual(["4:54", "5:06", "24:30"]);
    for (const r of [even!, neg!, pos!]) expect(r.finishTime).toBe("50:00");
  });

  it("half marathon in 1:45:00 keeps the finish time and never prints x:60", () => {
    for (const r of splitStrategyTable(21.0975, 6300)) {
      expect(r.finishSeconds).toBeCloseTo(6300, 6);
      expect(r.finishTime).toBe("1:45:00");
      expect(`${r.firstPace} ${r.secondPace} ${r.halfTime}`).not.toMatch(/:60/);
    }
  });

  it("returns an empty list for bad input", () => {
    expect(splitStrategyTable(0, 3000)).toEqual([]);
    expect(splitStrategyTable(10, -1)).toEqual([]);
    expect(splitStrategyTable(10, 3000, 11)).toEqual([]);
    expect(splitStrategyTable(10, Number.NaN)).toEqual([]);
  });
});
