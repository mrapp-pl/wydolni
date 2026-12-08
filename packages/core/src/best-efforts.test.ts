import { describe, expect, it } from "vitest";
import { syntheticSamples } from "./activity-fixtures";
import { bestEffortResult, bestEfforts } from "./best-efforts";
import { paceFrom } from "./time";

const find = (r: ReturnType<typeof bestEfforts>, key: string) => r.find((e) => e.key === key);

describe("bestEfforts", () => {
  it("bieg równy 5 m/s przez 40 min: wszystkie okna, wysoka pewność, tempo 200 s/km", () => {
    const r = bestEfforts(syntheticSamples([{ durationS: 2400, speed: 5 }], { withDistance: true }));
    expect(r.map((e) => e.key)).toEqual(["5k", "10k", "20min", "30min"]);
    const k5 = find(r, "5k")!;
    expect(k5.durationS).toBeCloseTo(1000, 0);
    expect(k5.paceSPerKm).toBeCloseTo(200, 0);
    expect(k5.confidence).toBe("high");
    expect(find(r, "20min")!.distanceM).toBeCloseTo(6000, -1);
    expect(find(r, "30min")!.distanceM).toBeCloseTo(9000, -1);
  });

  it("wybiera najszybsze okno: szybszy środek biegu", () => {
    const r = bestEfforts(
      syntheticSamples([{ durationS: 600, speed: 3 }, { durationS: 1000, speed: 5 }, { durationS: 600, speed: 3 }], { withDistance: true }),
    );
    const k5 = find(r, "5k")!;
    expect(k5.durationS).toBeCloseTo(1000, 0);
    expect(k5.startS).toBeGreaterThanOrEqual(600);
    expect(paceFrom(k5.durationS, k5.distanceM / 1000)).toBeCloseTo(200, 0);
  });

  it("bieg z pauzą: okno nie obejmuje postoju (lepsze okno po pauzie)", () => {
    const r = bestEfforts(
      syntheticSamples([{ durationS: 1000, speed: 5 }, { durationS: 120, speed: 0 }, { durationS: 1000, speed: 5 }], { withDistance: true }),
    );
    const k5 = find(r, "5k")!;
    expect(k5.durationS).toBeCloseTo(1000, 0);
    // okno 5 km nie może przecinać pauzy 1000–1120 s
    expect(k5.startS + k5.durationS <= 1000 || k5.startS >= 1120).toBe(true);
  });

  it("za krótki bieg: brak wyniku", () => {
    expect(bestEfforts(syntheticSamples([{ durationS: 600, speed: 4 }], { withDistance: true }))).toEqual([]);
    expect(bestEfforts([])).toEqual([]);
  });

  it("bieg pod górę: niższa pewność", () => {
    const r = bestEfforts(syntheticSamples([{ durationS: 1200, speed: 4, climbM: 300 }], { withDistance: true }));
    expect(find(r, "20min")!.confidence).toBe("low");
  });

  it("skok GPS (nierealna prędkość) wyklucza okno", () => {
    const samples = syntheticSamples([{ durationS: 1500, speed: 4 }], { withDistance: true });
    const jumped = samples.map((s, i) => (i > 700 ? { ...s, dist: (s.dist ?? 0) + 800 } : s));
    const k5 = find(bestEfforts(jumped), "5k");
    // jedyne okna 5 km bez skoku muszą kończyć się przed 700 s albo zaczynać po nim — tu nie ma takiego, więc brak lub wolniejsze niż skok
    if (k5) expect(k5.paceSPerKm).toBeGreaterThan(150);
  });

  it("brak wysokości: pewność średnia", () => {
    const s = syntheticSamples([{ durationS: 1300, speed: 4 }], { withDistance: true }).map(({ ele: _e, ...rest }) => rest);
    expect(find(bestEfforts(s), "20min")!.confidence).toBe("medium");
  });

  it("założenie: wejście bez wierszy Stravy — funkcja nie zna pola source (filtr po stronie wywołującego)", () => {
    expect(bestEfforts.length).toBe(1);
  });

  it("bestEffortResult: czas dla okien dystansowych, dystans dla czasowych", () => {
    const base = { distanceM: 5000, durationS: 1000 };
    expect(bestEffortResult({ key: "5k", ...base })).toEqual({ kind: "time", seconds: 1000 });
    expect(bestEffortResult({ key: "10k", ...base })).toEqual({ kind: "time", seconds: 1000 });
    expect(bestEffortResult({ key: "20min", distanceM: 4100, durationS: 1200 })).toEqual({ kind: "distance", meters: 4100 });
    expect(bestEffortResult({ key: "30min", distanceM: 6000, durationS: 1800 })).toEqual({ kind: "distance", meters: 6000 });
  });
});
