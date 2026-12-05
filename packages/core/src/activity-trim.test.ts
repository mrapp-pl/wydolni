import { describe, expect, it } from "vitest";
import { summarizeActivity, type ParsedActivity } from "./activity-model";
import { parseGpx } from "./activity-gpx";
import { activityToGpx, trimActivity } from "./activity-trim";
import { syntheticSamples } from "./activity-fixtures";

const START = "2026-11-02T06:00:00.000Z";
// 1200 s × 3 m/s = 3600 m, próbka co 5 s
const run = (over: Partial<ParsedActivity> = {}): ParsedActivity => ({
  format: "gpx",
  sport: "run",
  title: "Poranny bieg",
  startedAt: START,
  samples: syntheticSamples([{ durationS: 1200, speed: 3, hr: [120, 160] }], { stepS: 5 }),
  laps: [],
  device: {},
  ...over,
});

describe("trimActivity", () => {
  it("przeliczone sumy odpowiadają wybranemu fragmentowi", () => {
    const res = trimActivity(run(), 600, 3000);
    if (!res.ok) throw new Error(res.error);
    const s = summarizeActivity(res.activity);
    expect(s.distanceM!).toBeGreaterThan(2400 * 0.98);
    expect(s.distanceM!).toBeLessThan(2400 * 1.02);
    expect(s.durationS!).toBeGreaterThan(790);
    expect(s.durationS!).toBeLessThan(810);
    expect(s.avgPaceSPerKm!).toBeGreaterThan(330);
    expect(s.avgPaceSPerKm!).toBeLessThan(336);
    expect(res.activity.samples[0]!.t).toBe(0);
    // 600 m to ok. 200 s; pozycje GPS są zaokrąglone, więc pierwsza próbka może wypaść o krok później
    expect(["2026-11-02T06:03:20.000Z", "2026-11-02T06:03:25.000Z"]).toContain(res.activity.startedAt);
  });

  it("odrzuca nieprawidłowy zakres i nie zmienia oryginału", () => {
    const original = run();
    const snapshot = JSON.stringify(original);
    for (const [a, b] of [[500, 500], [900, 100], [-5, 100], [Number.NaN, 100], [0, Number.POSITIVE_INFINITY]] as const) {
      expect(trimActivity(original, a, b)).toEqual({ ok: false, error: "RANGE" });
    }
    expect(JSON.stringify(original)).toBe(snapshot);
  });

  it("mniej niż dwie próbki po przycięciu to błąd", () => {
    expect(trimActivity(run(), 1000, 1005)).toEqual({ ok: false, error: "TOO_FEW_SAMPLES" });
    expect(trimActivity(run(), 9000, 9500)).toEqual({ ok: false, error: "TOO_FEW_SAMPLES" });
    const tiny = run({ samples: run().samples.slice(0, 1) });
    expect(trimActivity(tiny, 0, 100)).toEqual({ ok: false, error: "TOO_FEW_SAMPLES" });
  });

  it("zeruje dystans urządzenia, przesuwa okrążenia i usuwa podsumowanie urządzenia", () => {
    const samples = syntheticSamples([{ durationS: 600, speed: 3 }], { stepS: 5, withDistance: true });
    const lap = (startT: number) => ({ startT, elapsedS: 100, timerS: 100, distanceM: 300, avgHr: null, maxHr: null, avgPower: null, avgCadence: null, trigger: null });
    const res = trimActivity(run({ samples, laps: [lap(0), lap(300), lap(500)], device: { distanceM: 1800 } }), 450, 1500);
    if (!res.ok) throw new Error(res.error);
    expect(res.activity.samples[0]!.dist).toBe(0);
    expect(res.activity.device).toEqual({});
    expect(res.activity.laps.map((l) => l.startT)).toEqual([150]);
  });
});

describe("activityToGpx", () => {
  it("przycięty GPX wczytany ponownie daje te same sumy", () => {
    const res = trimActivity(run(), 600, 3000);
    if (!res.ok) throw new Error(res.error);
    const again = parseGpx(activityToGpx(res.activity));
    const a = summarizeActivity(res.activity);
    const b = summarizeActivity(again);
    expect(b.distanceM).toBe(a.distanceM);
    expect(b.durationS).toBe(a.durationS);
    expect(b.avgHr).toBe(a.avgHr);
    expect(again.startedAt).toBe(res.activity.startedAt);
    expect(again.title).toBe("Poranny bieg");
  });

  it("escapuje tytuł", () => {
    const gpx = activityToGpx(run({ title: 'A & B <"x">' }));
    expect(gpx).toContain("<name>A &amp; B &lt;&quot;x&quot;&gt;</name>");
    expect(parseGpx(gpx).title).toBe('A & B <"x">');
  });
});
