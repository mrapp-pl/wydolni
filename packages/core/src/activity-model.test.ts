import { describe, expect, it } from "vitest";
import { syntheticSamples } from "./activity-fixtures";
import {
  downsampleSamples,
  elevationChange,
  groupByWeek,
  weekDistance,
  haversineM,
  hideRouteNear,
  normalizeRunCadence,
  prepareImport,
  prepareSamples,
  routeEndpoints,
  sliceWeeks,
  summarizeActivity,
  startIsLater,
  warsawDateTimeToIso,
  warsawLocalDate,
  warsawLocalTime,
  weekStartOf,
  type ParsedActivity,
} from "./activity-model";

describe("haversineM", () => {
  it("1° szerokości ≈ 111,2 km", () => {
    expect(haversineM({ lat: 52, lon: 21 }, { lat: 53, lon: 21 })).toBeCloseTo(111_195, -1);
  });
});

describe("prepareSamples", () => {
  it("postój (dryf GPS) nie dodaje dystansu ani czasu ruchu", () => {
    const samples = syntheticSamples([
      { durationS: 60, speed: 4 },
      { durationS: 30, speed: 0.1 },
      { durationS: 60, speed: 4 },
    ]);
    const p = prepareSamples(samples);
    const last = p[p.length - 1]!;
    expect(last.d).toBeCloseTo(480, 0);
    expect(last.mt).toBe(120);
    expect(last.t).toBe(150);
  });

  it("dystans z urządzenia ma pierwszeństwo przed GPS", () => {
    const p = prepareSamples([
      { t: 0, dist: 0, lat: 52, lon: 21 },
      { t: 10, dist: 40, lat: 52.01, lon: 21 },
    ]);
    expect(p[1]!.d).toBe(40);
  });

  it("bez dystansu: przerwa w zapisie > 30 s to pauza", () => {
    const p = prepareSamples([{ t: 0, hr: 100 }, { t: 5, hr: 100 }, { t: 125, hr: 100 }]);
    expect(p[2]!.mt).toBe(5);
  });
});

describe("elevationChange", () => {
  it("podbieg 100 m = 100 m w górę, szum ±1 m nie sumuje się", () => {
    const climb = Array.from({ length: 101 }, (_, i) => ({ t: i, ele: i }));
    expect(elevationChange(climb)).toEqual({ gainM: 100, lossM: 0 });
    const noise = Array.from({ length: 200 }, (_, i) => ({ t: i, ele: 100 + (i % 2 ? 1 : -1) * 0.9 }));
    expect(elevationChange(noise)).toEqual({ gainM: 0, lossM: 0 });
    expect(elevationChange([{ t: 0 }])).toBeNull();
  });
});

describe("summarizeActivity", () => {
  it("10 km po 4:00/km z GPS", () => {
    const samples = syntheticSamples([{ durationS: 2400, speed: 1000 / 240, hr: [140, 160], climbM: 30 }]);
    const totals = summarizeActivity({ samples, device: {} });
    expect(totals.durationS).toBe(2400);
    expect(totals.distanceM! / 10_000).toBeCloseTo(1, 2);
    expect(totals.avgPaceSPerKm!).toBeCloseTo(240, -1);
    expect(totals.avgHr).toBe(150);
    expect(totals.maxHr).toBe(160);
    expect(totals.elevationGainM).toBeCloseTo(30, 0);
  });

  it("wartości z urządzenia mają pierwszeństwo", () => {
    const samples = syntheticSamples([{ durationS: 600, speed: 3, hr: [130, 130] }]);
    const totals = summarizeActivity({ samples, device: { distanceM: 1795.4, durationS: 610, avgHr: 131 } });
    expect(totals).toMatchObject({ distanceM: 1795.4, durationS: 610, avgHr: 131, maxHr: 130 });
  });
});

describe("summarizeActivity: values that cannot be real", () => {
  it("0 bpm from a watch without a strap means no heart rate, not a refused workout", () => {
    const samples = syntheticSamples([{ durationS: 600, speed: 3 }]).map((s) => ({ ...s, hr: 0 }));
    expect(summarizeActivity({ samples, device: { avgHr: 0, maxHr: 0 } })).toMatchObject({ avgHr: null, maxHr: null, durationS: 600 });
  });

  it("falls back to the samples when a device total is out of range", () => {
    const samples = syntheticSamples([{ durationS: 600, speed: 3, hr: [130, 130] }]);
    const totals = summarizeActivity({ samples, device: { avgHr: 255, maxHr: 5, durationS: -1, avgPower: 65_535, elevationGainM: -4 } });
    expect(totals).toMatchObject({ avgHr: 130, maxHr: 130, durationS: 600, avgPower: null });
    expect(totals.elevationGainM ?? 0).toBeGreaterThanOrEqual(0);
  });
});

describe("downsampleSamples", () => {
  it("1 Hz → ~1 próbka / 5 s, start i meta bez zmian", () => {
    const samples = syntheticSamples([{ durationS: 3600, speed: 3, hr: [120, 160] }]);
    const reduced = downsampleSamples(samples, 5);
    expect(reduced.length).toBeGreaterThan(700);
    expect(reduced.length).toBeLessThan(730);
    expect(reduced[0]).toEqual(samples[0]);
    expect(reduced[reduced.length - 1]).toEqual(samples[samples.length - 1]);
    // podsumowanie ze zredukowanego strumienia nadal zgodne
    const full = summarizeActivity({ samples, device: {} });
    const small = summarizeActivity({ samples: reduced, device: {} });
    expect(Math.abs(small.distanceM! - full.distanceM!)).toBeLessThan(15);
    expect(Math.abs(small.avgHr! - full.avgHr!)).toBeLessThanOrEqual(1);
  });
});

describe("normalizeRunCadence", () => {
  it("podwaja kadencję zapisaną na jedną nogę tylko w biegu", () => {
    const samples = [{ t: 0, cad: 88 }, { t: 1, cad: 90 }];
    expect(normalizeRunCadence(samples, "run").map((s) => s.cad)).toEqual([176, 180]);
    expect(normalizeRunCadence(samples, "ride").map((s) => s.cad)).toEqual([88, 90]);
    expect(normalizeRunCadence([{ t: 0, cad: 178 }], "run")[0]!.cad).toBe(178);
  });
});

describe("czas w Polsce", () => {
  it("data dnia i godzina w Europe/Warsaw (zima +1, lato +2)", () => {
    expect(warsawLocalDate("2026-10-31T23:30:00Z")).toBe("2026-11-01");
    expect(warsawLocalDate("2026-07-01T22:30:00Z")).toBe("2026-07-02");
    expect(warsawLocalDate("2026-07-01T21:30:00Z")).toBe("2026-07-01");
    expect(warsawLocalTime("2026-11-02T06:30:00Z")).toBe("07:30");
    // zmiana czasu 29.03.2026 o 01:00 UTC
    expect(warsawLocalTime("2026-03-29T00:59:00Z")).toBe("01:59");
    expect(warsawLocalTime("2026-03-29T01:00:00Z")).toBe("03:00");
  });

  it("wpisana data i godzina → UTC", () => {
    expect(warsawDateTimeToIso("2026-11-02", "07:30")).toBe("2026-11-02T06:30:00.000Z");
    expect(warsawDateTimeToIso("2026-07-01", "7:05")).toBe("2026-07-01T05:05:00.000Z");
    expect(warsawDateTimeToIso("2026-02-30", "07:00")).toBeNull();
    expect(warsawDateTimeToIso("2026-11-02", "25:00")).toBeNull();
  });

  it("poniedziałek tygodnia", () => {
    expect(weekStartOf("2026-11-02")).toBe("2026-11-02");
    expect(weekStartOf("2026-11-08")).toBe("2026-11-02");
    expect(weekStartOf("2026-11-01")).toBe("2026-10-26");
  });
});

describe("groupByWeek", () => {
  it("tygodnie od najnowszego z sumą km", () => {
    const a = (local_date: string, km: number) => ({
      local_date,
      started_at: `${local_date}T06:00:00.000Z`,
      distance_m: km * 1000,
      duration_s: km * 300,
    });
    const weeks = groupByWeek([a("2026-10-27", 10), a("2026-11-03", 8), a("2026-11-02", 12), a("2026-10-30", 5)]);
    expect(weeks.map((w) => [w.weekStart, w.weekEnd, w.distanceM, w.count])).toEqual([
      ["2026-11-02", "2026-11-08", 20_000, 2],
      ["2026-10-26", "2026-11-01", 15_000, 2],
    ]);
    expect(weeks[0]!.items.map((i) => i.local_date)).toEqual(["2026-11-03", "2026-11-02"]);
  });
});

describe("sliceWeeks", () => {
  const weeks = Array.from({ length: 30 }, (_, i) => i);
  it("pokazuje po 8 tygodni i kończy, gdy nic nie zostało", () => {
    let visible = 8;
    expect(sliceWeeks(weeks, visible)).toEqual({ shown: weeks.slice(0, 8), hasMore: true });
    visible += 8;
    visible += 8;
    expect(sliceWeeks(weeks, visible).shown).toHaveLength(24);
    visible += 8;
    expect(sliceWeeks(weeks, visible)).toEqual({ shown: weeks, hasMore: false });
  });
  it("krótka lista bez przycisku, zła liczba bez błędu", () => {
    expect(sliceWeeks([1, 2], 8)).toEqual({ shown: [1, 2], hasMore: false });
    expect(sliceWeeks([1, 2], -3)).toEqual({ shown: [], hasMore: true });
    expect(sliceWeeks([], 8)).toEqual({ shown: [], hasMore: false });
  });
});

describe("prywatność trasy", () => {
  it("start i meta oznaczone; pozycje w promieniu ukryte", () => {
    const samples = syntheticSamples([{ durationS: 600, speed: 3 }]);
    const ends = routeEndpoints(samples)!;
    expect(ends.start).toEqual({ lat: 52.2, lon: 21 });
    const hidden = hideRouteNear(samples, [ends.start, ends.end], 200);
    const withGps = hidden.filter((s) => s.lat !== undefined);
    expect(withGps.length).toBeGreaterThan(0);
    expect(withGps.length).toBeLessThan(samples.length - 100);
    expect(hidden.every((s) => s.ele !== undefined)).toBe(true);
    expect(routeEndpoints([{ t: 0, hr: 100 }])).toBeNull();
  });
});

describe("prepareImport", () => {
  it("podsumowanie z pełnych danych, zapis zredukowany, data dnia w Polsce", () => {
    const parsed: ParsedActivity = {
      format: "gpx",
      sport: "run",
      title: "Bieg",
      startedAt: "2026-11-01T23:15:00.000Z",
      samples: syntheticSamples([{ durationS: 1800, speed: 3.5, hr: [140, 150] }]),
      laps: [],
      device: {},
    };
    const imp = prepareImport(parsed);
    expect(imp.localDate).toBe("2026-11-02");
    expect(imp.samples.length).toBeLessThan(400);
    expect(imp.totals.durationS).toBe(1800);
    expect(imp).toMatchObject({ hasGps: true, hasHr: true, hasPower: false, stepS: 5 });
    expect(imp.endpoints).not.toBeNull();
  });
});

describe("weekDistance", () => {
  const a = (sport: string, km: number | null) => ({ sport, distance_m: km === null ? null : km * 1000 });
  it("a week with runs and a ride shows the running km, so it agrees with the plan and the trends", () => {
    expect(weekDistance([a("run", 12), a("treadmill", 8), a("ride", 24.3), a("strength", null)])).toEqual({ distanceM: 20000, runsOnly: true });
  });
  it("a week of runs or a week without runs shows everything", () => {
    expect(weekDistance([a("run", 12), a("strength", null)])).toEqual({ distanceM: 12000, runsOnly: false });
    expect(weekDistance([a("ride", 40), a("walk", 5)])).toEqual({ distanceM: 45000, runsOnly: false });
    expect(weekDistance([])).toEqual({ distanceM: 0, runsOnly: false });
  });
});

describe("startIsLater", () => {
  const now = new Date("2026-12-23T16:45:00Z"); // 17:45 in Warsaw
  it("is a start that has not come on either clock", () => {
    expect(startIsLater("2026-12-23", "18:00", now, 60)).toBe(true);
    expect(startIsLater("2026-12-23", "17:45", now, 60)).toBe(false);
    expect(startIsLater("2026-12-22", "18:00", now, 60)).toBe(false);
  });
  it("not a start that has passed for a runner east of Poland, nor in Poland for one further west", () => {
    expect(startIsLater("2026-12-23", "18:00", now, 120)).toBe(false); // 18:45 in Athens
    expect(startIsLater("2026-12-23", "17:30", now, 0)).toBe(false); // 16:45 in London
    expect(startIsLater("2026-12-23", "19:00", now, 120)).toBe(true);
  });
  it("says nothing about an empty or unreadable time", () => {
    expect(startIsLater("2026-12-23", "", now, 60)).toBe(false);
    expect(startIsLater("", "18:00", now, 60)).toBe(false);
  });
});
