import { describe, expect, it } from "vitest";
import { ActivityParseError, summarizeActivity, type ParsedActivity } from "./activity-model";
import { MAX_MERGE_OFFER_GAP_S, mergeActivities, planFileMerge } from "./activity-merge";
import { syntheticSamples } from "./activity-fixtures";

// `lon` — punkt startu (po restarcie zegarka bieg zaczyna się tam, gdzie skończył się pierwszy plik)
const part = (startedAt: string, durationS: number, over: Partial<ParsedActivity> = {}, lon = 21.0): ParsedActivity => ({
  format: "gpx",
  sport: "run",
  title: null,
  startedAt,
  samples: syntheticSamples([{ durationS, speed: 3 }], { stepS: 5, lon }),
  laps: [],
  device: {},
  ...over,
});

const A = "2026-11-02T06:00:00.000Z";
const B_AFTER_PAUSE = "2026-11-02T06:20:00.000Z"; // a trwa 600 s → 10 min przerwy

describe("mergeActivities", () => {
  const a = part(A, 600);
  // 1800 m na wschód ≈ 0,0265° długości geograficznej na 52,2°N
  const b = part(B_AFTER_PAUSE, 600, {}, a.samples[a.samples.length - 1]!.lon!);

  it("dystans to suma, a czas ruchu nie liczy przerwy", () => {
    const sa = summarizeActivity(a);
    const sb = summarizeActivity(b);
    const s = summarizeActivity(mergeActivities(a, b));
    expect(s.durationS!).toBeGreaterThanOrEqual(sa.durationS! + sb.durationS! - 10);
    expect(s.durationS!).toBeLessThanOrEqual(sa.durationS! + sb.durationS! + 10);
    expect(s.distanceM!).toBeGreaterThan((sa.distanceM! + sb.distanceM!) * 0.97);
    expect(s.distanceM!).toBeLessThan((sa.distanceM! + sb.distanceM!) * 1.03 + 100);
    expect(s.elapsedS!).toBeGreaterThan(1700);
  });

  it("kolejność argumentów nie ma znaczenia, start = wcześniejszy plik", () => {
    const m = mergeActivities(b, a);
    expect(m.startedAt).toBe(A);
    expect(m.samples[0]!.t).toBe(0);
    expect(m.samples.every((s, i, arr) => i === 0 || s.t > arr[i - 1]!.t)).toBe(true);
  });

  it("dystans z urządzenia drugiego pliku jest przesunięty o dystans pierwszego", () => {
    const withDist = (p: ParsedActivity): ParsedActivity => ({ ...p, samples: p.samples.map((s, i) => ({ ...s, dist: i * 15 })) });
    const m = mergeActivities(withDist(a), withDist(b));
    const dists = m.samples.map((s) => s.dist!);
    expect(dists.every((d, i) => i === 0 || d >= dists[i - 1]!)).toBe(true);
    expect(summarizeActivity(m).distanceM!).toBeCloseTo((a.samples.length - 1) * 15 + (b.samples.length - 1) * 15, -1);
  });

  it("sumuje wartości urządzenia, a średnie zostawia do policzenia", () => {
    const m = mergeActivities(
      part(A, 60, { device: { durationS: 100, distanceM: 1000, avgHr: 150, maxHr: 170 } }),
      part("2026-11-02T06:10:00.000Z", 60, { device: { durationS: 50, distanceM: 400, avgHr: 130, maxHr: 180 } }),
    );
    expect(m.device).toEqual({ durationS: 150, distanceM: 1400, maxHr: 180 });
  });

  it("nakładanie ponad 30 s to błąd, do 30 s przechodzi", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return e instanceof ActivityParseError ? e.code : "other";
      }
      return null;
    };
    expect(code(() => mergeActivities(a, part("2026-11-02T06:05:00.000Z", 600)))).toBe("MERGE_OVERLAP");
    expect(code(() => mergeActivities(a, part("2026-11-02T06:09:40.000Z", 600)))).toBeNull();
  });

  it("inny dzień, inny sport i pusty plik dają czytelny kod", () => {
    const code = (p: ParsedActivity, q: ParsedActivity) => {
      try {
        mergeActivities(p, q);
      } catch (e) {
        return (e as ActivityParseError).code;
      }
      return null;
    };
    expect(code(a, part("2026-11-03T06:00:00.000Z", 60))).toBe("MERGE_DAY");
    expect(code(a, part(B_AFTER_PAUSE, 60, { sport: "ride" }))).toBe("MERGE_SPORT");
    expect(code(a, part(B_AFTER_PAUSE, 60, { samples: [] }))).toBe("EMPTY");
  });

  it("okrążenia drugiego pliku dostają przesunięty start", () => {
    const lap = { startT: 0, elapsedS: 60, timerS: 60, distanceM: 200, avgHr: null, maxHr: null, avgPower: null, avgCadence: null, trigger: null };
    const m = mergeActivities(part(A, 600, { laps: [lap] }), part(B_AFTER_PAUSE, 60, { laps: [lap] }));
    expect(m.laps.map((l) => l.startT)).toEqual([0, 1200]);
  });
});

describe("planFileMerge", () => {
  const a = part(A, 600);
  const lon = a.samples[a.samples.length - 1]!.lon!;

  it("offers a merge for two close files of the same day and sport, with distance and time", () => {
    const plan = planFileMerge(part(B_AFTER_PAUSE, 600, {}, lon), a);
    expect(plan.kind).toBe("offer");
    if (plan.kind === "offer") {
      expect(plan.durationS).toBe(1200);
      expect(plan.distanceM).toBeGreaterThan(3000);
    }
  });

  it("does not offer when files are far apart, other sport, other day or empty", () => {
    expect(planFileMerge(a, part("2026-11-02T06:00:00.000Z".replace("06", "12"), 600)).kind).toBe("separate");
    expect(planFileMerge(a, part(B_AFTER_PAUSE, 600, { sport: "ride" })).kind).toBe("separate");
    expect(planFileMerge(a, part("2026-11-03T06:20:00.000Z", 600)).kind).toBe("separate");
    expect(planFileMerge(a, part(B_AFTER_PAUSE, 600, { samples: [] })).kind).toBe("separate");
    expect(MAX_MERGE_OFFER_GAP_S).toBe(7200);
  });

  it("reports an overlap error instead of merging", () => {
    expect(planFileMerge(a, part("2026-11-02T06:05:00.000Z", 600))).toEqual({ kind: "error", code: "MERGE_OVERLAP" });
  });
});
