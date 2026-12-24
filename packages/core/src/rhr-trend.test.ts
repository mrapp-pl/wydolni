import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { RHR_BAND, restingHrBand, type RhrDay } from "./rhr-trend";

const TODAY = "2026-12-20";

/** `n` days ending `endOffset` days before today, value from `f(i)`; `null` skips the day. */
function series(from: number, to: number, f: (i: number) => number | null): RhrDay[] {
  const out: RhrDay[] = [];
  for (let off = from; off >= to; off--) {
    const v = f(from - off);
    if (v !== null) out.push({ day: addDays(TODAY, -off), rhr: v });
  }
  return out;
}

// 28 baseline days before the 7-day window: days -34 … -7
const baseline = (f: (i: number) => number = (i) => 52 + (i % 3)) => series(34, 7, f);

describe("restingHrBand (#2346)", () => {
  it("stable series stays within the band", () => {
    const rows = [...baseline(), ...series(6, 0, (i) => 52 + (i % 3))];
    const r = restingHrBand(rows, TODAY);
    expect(r.state).toBe("within");
    expect(r.usual).toBe(53);
    expect(r.latest?.day).toBe(TODAY);
    expect(r.daysAbove).toBe(0);
  });

  it("a slow drift up for three days is named, with the run length", () => {
    const rows = [...baseline(), ...series(6, 3, () => 53), ...series(2, 0, () => 60)];
    const r = restingHrBand(rows, TODAY);
    expect(r.state).toBe("above");
    expect(r.daysAbove).toBe(3);
    expect(r.high).toBeLessThan(60);
  });

  it("a single spike is no verdict", () => {
    const rows = [...baseline(), ...series(6, 1, () => 53), { day: TODAY, rhr: 70 }];
    const r = restingHrBand(rows, TODAY);
    expect(r.state).toBe("within");
    expect(r.daysAbove).toBe(0);
  });

  it("two days above is still no verdict", () => {
    const rows = [...baseline(), ...series(6, 2, () => 53), ...series(1, 0, () => 62)];
    expect(restingHrBand(rows, TODAY).state).toBe("within");
  });

  it("three days below the band is named as below", () => {
    const rows = [...baseline(), ...series(6, 3, () => 53), ...series(2, 0, () => 44)];
    const r = restingHrBand(rows, TODAY);
    expect(r.state).toBe("below");
    expect(r.daysBelow).toBe(3);
  });

  it("a gap in the readings ends the run", () => {
    const rows = [...baseline(), ...series(6, 4, () => 53), { day: addDays(TODAY, -3), rhr: 62 }, { day: addDays(TODAY, -2), rhr: 62 }, { day: TODAY, rhr: 62 }];
    expect(restingHrBand(rows, TODAY).state).toBe("within");
  });

  it("today without a value does not end the run", () => {
    const rows = [...baseline(), ...series(6, 4, () => 53), ...series(3, 1, () => 62)];
    const r = restingHrBand(rows, TODAY);
    expect(r.state).toBe("above");
    expect(r.latest?.day).toBe(addDays(TODAY, -1));
  });

  it("fewer than 10 baseline readings is insufficient and says how many are missing", () => {
    const rows = [...series(34, 28, () => 52), ...series(6, 0, () => 60)];
    const r = restingHrBand(rows, TODAY);
    expect(r.state).toBe("insufficient");
    expect(r.readings).toBe(7);
    expect(r.missing).toBe(3);
    expect(r.low).toBeUndefined();
  });

  it("identical values keep a band of at least ±3 bpm, so a 1 bpm change is not flagged", () => {
    const rows = [...baseline(() => 50), ...series(6, 0, () => 52)];
    const r = restingHrBand(rows, TODAY);
    expect(r.low).toBe(50 - RHR_BAND.minHalfBpm);
    expect(r.high).toBe(50 + RHR_BAND.minHalfBpm);
    expect(r.state).toBe("within");
  });

  it("ignores implausible values and nulls", () => {
    const rows = [...baseline(), { day: TODAY, rhr: 0 }, { day: addDays(TODAY, -1), rhr: null }, { day: addDays(TODAY, -2), rhr: 400 }];
    const r = restingHrBand(rows, TODAY);
    expect(r.latest).toBeUndefined();
    expect(r.state).toBe("within");
  });

  it("readings inside the window do not raise their own band", () => {
    const rows = [...baseline(), ...series(6, 0, () => 64)];
    expect(restingHrBand(rows, TODAY).state).toBe("above");
  });
});
