import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { volumeVsUsual, type RunDay } from "./volume-vs-usual";

const today = "2026-12-06";
// one run per window, `daysAgo` days before today
const run = (daysAgo: number, km: number, min = km * 6): RunDay => ({ date: addDays(today, -daysAgo), distanceKm: km, durationS: min * 60 });
const history = (kms: number[]) => kms.map((km, i) => run(7 * (i + 1) + 2, km)); // windows 1..n back

describe("volumeVsUsual", () => {
  it("heavier: 30 km vs usual 25 km", () => {
    const r = volumeVsUsual([run(1, 30), ...history([25, 25, 25, 25])], today)!;
    expect(r.label).toBe("heavier");
    expect(r.pct).toBe(20);
    expect(r.usualKm).toBe(25);
    expect(r.windows).toBe(4);
    expect(r.timePct).toBe(20);
  });
  it("lighter and typical bands", () => {
    expect(volumeVsUsual([run(1, 20), ...history([25, 25, 25, 25])], today)!.label).toBe("lighter");
    const t = volumeVsUsual([run(1, 26), ...history([25, 25, 25, 25])], today)!;
    expect(t.label).toBe("typical");
    expect(t.pct).toBe(0);
  });
  it("uses the median, so one outlier week does not move the baseline", () => {
    const r = volumeVsUsual([run(1, 30), ...history([30, 30, 30, 90])], today)!;
    expect(r.usualKm).toBe(30);
    expect(r.label).toBe("typical");
  });
  it("shows the available range with 2-3 previous windows, null with fewer", () => {
    expect(volumeVsUsual([run(1, 30), ...history([25, 25])], today)!.windows).toBe(2);
    expect(volumeVsUsual([run(1, 30), ...history([25])], today)).toBeNull();
    expect(volumeVsUsual([], today)).toBeNull();
  });
  it("a zero-km window inside the history counts as a rest week", () => {
    const days = [run(1, 30), run(7 + 2, 20), run(21 + 2, 20), run(28 + 2, 20)]; // window 2 empty
    const r = volumeVsUsual(days, today)!;
    expect(r.windows).toBe(4);
    expect(r.usualKm).toBe(20);
  });
  it("tiny usual volume gives null instead of a misleading percentage", () => {
    expect(volumeVsUsual([run(1, 10), ...history([2, 3, 2, 3])], today)).toBeNull();
  });
  it("ignores future days and bad numbers", () => {
    const r = volumeVsUsual([run(-3, 99), { date: addDays(today, -1), distanceKm: Number.NaN, durationS: 0 }, run(1, 30), ...history([25, 25, 25, 25])], today)!;
    expect(r.km).toBe(30);
  });
});
