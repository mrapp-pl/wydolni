import { describe, expect, it } from "vitest";
import { handicapStart, meetingPoint } from "./handicap-start";
import { formatDuration } from "./time";

describe("handicapStart", () => {
  it("równe tempa → brak opóźnienia", () => {
    expect(handicapStart(330, 330, 10)).toEqual({ fasterRunner: "none", delaySeconds: 0, finishSeconds: 3300 });
  });
  it("A szybsza o 30 s/km na 10 km → A czeka 5 minut", () => {
    const r = handicapStart(300, 330, 10)!;
    expect(r.fasterRunner).toBe("a");
    expect(r.delaySeconds).toBe(300);
    expect(r.finishSeconds).toBe(3300);
  });
  it("B szybsza → symetrycznie", () => {
    const r = handicapStart(360, 300, 5)!;
    expect(r.fasterRunner).toBe("b");
    expect(r.delaySeconds).toBe(300);
  });
  it("duża różnica: 4:00 vs 8:00 na 21,0975 km", () => {
    const r = handicapStart(240, 480, 21.0975)!;
    expect(r.delaySeconds).toBe(Math.round(21.0975 * 240));
    expect(formatDuration(r.delaySeconds)).toBe("1:24:23");
  });
  it("niepoprawne wejście → null", () => {
    expect(handicapStart(0, 300, 10)).toBeNull();
    expect(handicapStart(300, -1, 10)).toBeNull();
    expect(handicapStart(300, 300, 0)).toBeNull();
    expect(handicapStart(NaN, 300, 10)).toBeNull();
    expect(handicapStart(300, Infinity, 10)).toBeNull();
  });
});

describe("meetingPoint", () => {
  it("równe tempa → w połowie trasy", () => {
    const r = meetingPoint(300, 300, 10)!;
    expect(r.fromAKm).toBe(5);
    expect(r.fromBKm).toBe(5);
    expect(r.meetAfterSeconds).toBe(1500);
  });
  it("szybsza osoba przebiega dłuższy odcinek", () => {
    const r = meetingPoint(240, 360, 10)!; // A 4:00, B 6:00 → A pokonuje 60% trasy
    expect(r.fromAKm).toBe(6);
    expect(r.fromBKm).toBe(4);
    expect(r.meetAfterSeconds).toBe(1440);
  });
  it("odcinki zawsze sumują się do dystansu", () => {
    for (const [a, b, d] of [[251, 399, 7.3], [310, 311, 3], [200, 600, 12.5]] as const) {
      const r = meetingPoint(a, b, d)!;
      expect(Math.round((r.fromAKm + r.fromBKm) * 10) / 10).toBe(Math.round(d * 10) / 10);
    }
  });
  it("niepoprawne wejście → null", () => {
    expect(meetingPoint(0, 300, 10)).toBeNull();
    expect(meetingPoint(300, 300, -2)).toBeNull();
    expect(meetingPoint(300, NaN, 10)).toBeNull();
  });
});
