import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { timeForFitnessIndex } from "./paces";
import { intervalTimes, PACE_TABLE_DISTANCES, paceTableBySlug, paceTableRows, trackSplitsTable } from "./pace-table";
import { estimateRpe, loadSeries, loadStatus, sessionLoad } from "./training-load";
import type { LoadActivity } from "./training-load";

// Złote wartości, część 4: tabela tempa, odcinki, obciążenie treningowe (model Banistera / CTL–ATL) i kolejny
// punkt tabeli VDOT. Oczekiwane liczby z rachunku ręcznego (s = tempo × dystans) lub ze wzoru zamkniętego,
// nie z uruchomienia funkcji.

describe("tabela tempa: czas = tempo [s/km] × dystans [km] (definicja)", () => {
  const row = (slug: string, pace: number) => paceTableRows(paceTableBySlug(slug)!).find((r) => r.paceSecPerKm === pace)!;

  it("5 km: 5:00/km → 25:00 i 12,0 km/h; 4:00/km → 20:00 i 15,0 km/h", () => {
    expect(row("5-km", 300)).toMatchObject({ pace: "5:00", timeSeconds: 1500, time: "25:00", speedKmh: 12 });
    expect(row("5-km", 240)).toMatchObject({ timeSeconds: 1200, time: "20:00", speedKmh: 15 });
  });

  it("10 km: 5:00/km → 50:00; 6:00/km → 1:00:00 i 10,0 km/h", () => {
    expect(row("10-km", 300).time).toBe("50:00");
    expect(row("10-km", 360)).toMatchObject({ timeSeconds: 3600, time: "1:00:00", speedKmh: 10 });
  });

  it("półmaraton 21,0975 km: 5:00/km → 6329,25 s ≈ 1:45:29; 4:00/km → 5063,4 s ≈ 1:24:23", () => {
    // 21,0975 × 300 = 6329,25; 21,0975 × 240 = 5063,4
    expect(row("polmaraton", 300).time).toBe("1:45:29");
    expect(row("polmaraton", 240).time).toBe("1:24:23");
  });

  it("maraton 42,195 km: 4:15/km → 10759,725 s ≈ 2:59:20 (tempo „na poniżej 3 h”)", () => {
    // 42,195 × 255 = 10759,725 → 10760 s = 2 h 59 min 20 s
    expect(row("maraton", 255)).toMatchObject({ pace: "4:15", time: "2:59:20" });
  });

  it("liczba wierszy: (do − od) / 5 s + 1 (5 km: 3:30–8:00 → 55; maraton: 4:15–8:00 → 46)", () => {
    expect(paceTableRows(paceTableBySlug("5-km")!)).toHaveLength((480 - 210) / 5 + 1);
    expect(paceTableRows(paceTableBySlug("maraton")!)).toHaveLength((480 - 255) / 5 + 1);
    expect(PACE_TABLE_DISTANCES.map((d) => d.distanceKm).slice(0, 15)).toEqual([5, 10, 15, 20, 21.0975, 30, 42.195, 3, 1.5, 1.609344, 2, 9, 14, 16, 35]);
    expect(PACE_TABLE_DISTANCES.slice(15, 19).map((d) => d.distanceKm)).toEqual([8, 12, 25, expect.closeTo(16.09344, 5)]);
    expect(PACE_TABLE_DISTANCES.slice(19).map((d) => d.distanceKm)).toEqual([11, 13, 17, 18, 40, 50, 100, expect.closeTo(80.4672, 4)]);
  });
});

describe("czasy odcinków i tabela bieżni: czas = tempo × dystans (rachunek)", () => {
  it("tempo 5:00/km: 400 m = 120 s, 1000 m = 300 s, 1600 m = 480 s, 3000 m = 900 s", () => {
    const t = new Map(intervalTimes(300).map((i) => [i.distanceM, i.seconds]));
    expect(t.get(400)).toBe(120);
    expect(t.get(1000)).toBe(300);
    expect(t.get(1600)).toBe(480);
    expect(t.get(3000)).toBe(900);
  });

  it("tempo 4:00/km: 200 m = 48 s, 800 m = 192 s", () => {
    const t = new Map(intervalTimes(240).map((i) => [i.distanceM, i.seconds]));
    expect(t.get(200)).toBe(48);
    expect(t.get(800)).toBe(192);
  });

  it("tabela bieżni: 13 wierszy (3:30–6:30 co 15 s); 3:30 → 200 m 42 s, 400 m 84 s; 6:30 → 1600 m 624 s", () => {
    const rows = trackSplitsTable();
    expect(rows).toHaveLength((390 - 210) / 15 + 1);
    // kolejność odcinków: 200, 400, 800, 1000, 1600 m
    expect(rows[0]).toEqual({ paceSecPerKm: 210, splitSeconds: [42, 84, 168, 210, 336] });
    expect(rows.at(-1)).toEqual({ paceSecPerKm: 390, splitSeconds: [78, 156, 312, 390, 624] });
    // 4:15/km = 255 s/km: 200 m = 51 s, 400 m = 102 s, 800 m = 204 s, 1600 m = 408 s
    expect(rows.find((r) => r.paceSecPerKm === 255)!.splitSeconds).toEqual([51, 102, 204, 255, 408]);
  });
});

describe("obciążenie treningowe: sesyjne RPE (Foster 2001) i model CTL/ATL (Banister 1975)", () => {
  const act = (date: string, durationS: number, rpe: number | null, extra: Partial<LoadActivity> = {}): LoadActivity => ({
    date,
    durationS,
    rpe,
    sport: "run",
    ...extra,
  });

  it("sRPE = minuty × RPE: 60 min × 5 = 300; 45 min × 6 = 270; 90 min × 3 = 270 jednostek", () => {
    expect(sessionLoad(act("2026-05-01", 3600, 5))).toEqual({ load: 300, estimated: false, source: "rpe" });
    expect(sessionLoad(act("2026-05-01", 2700, 6)).load).toBe(270);
    expect(sessionLoad(act("2026-05-01", 5400, 3)).load).toBe(270);
  });

  it("bez RPE: szacunek 9 start / 3 easy / 4 inny; trening bez oceny jest oznaczony jako szacowany", () => {
    expect(estimateRpe({ race: true })).toBe(9);
    expect(estimateRpe({ unitCode: "E1" })).toBe(3);
    expect(estimateRpe({})).toBe(4);
    // 60 min × 3 = 180
    expect(sessionLoad(act("2026-05-01", 3600, null, { unitCode: "E1" }))).toEqual({ load: 180, estimated: true, source: "guess" });
  });

  it("jeden impuls 600 w dniu końcowym: CTL = 600/42 = 14,3; ATL = 600/7 = 85,7; forma = −71,4", () => {
    const s = loadSeries([act("2026-05-31", 6000, 6)], "2026-05-31", "2026-05-31"); // 100 min × 6 = 600
    expect(s.points).toHaveLength(1);
    expect(s.points[0]).toMatchObject({ load: 600, fitness: 14.3, fatigue: 85.7, form: -71.4 });
  });

  it("dzień po impulsie (bez treningu): CTL × 41/42 = 13,9; ATL × 6/7 = 73,5", () => {
    // 600/42 × 41/42 = 13,9456; 600/7 × 6/7 = 73,4694
    const s = loadSeries([act("2026-05-30", 6000, 6)], "2026-05-31", "2026-05-31");
    expect(s.points[0]).toMatchObject({ load: 0, fitness: 13.9, fatigue: 73.5 });
  });

  it("stałe obciążenie 300 codziennie przez 85 dni: wzór L·(1 − (1 − 1/τ)^n)", () => {
    // CTL = 300 × (1 − (41/42)^85) = 261,31; ATL = 300 × (1 − (6/7)^85) = 299,9994; forma = −38,69
    const from = "2026-06-30";
    const acts: LoadActivity[] = [];
    for (let i = -84; i <= 0; i++) acts.push(act(addDays(from, i), 3600, 5));
    const s = loadSeries(acts, from, from);
    expect(s.points[0]).toMatchObject({ load: 300, fitness: 261.3, fatigue: 300, form: -38.7 });
  });

  it("stałe obciążenie przez 28+ dni: acute:chronic = 7-dniowa / 28-dniowa średnia = 1,0, bez skoku", () => {
    const to = "2026-06-30";
    const acts: LoadActivity[] = [];
    for (let i = -120; i <= 0; i++) acts.push(act(addDays(to, i), 3600, 5));
    const st = loadStatus(loadSeries(acts, addDays(to, -27), to));
    expect(st.acuteChronic).toBe(1);
    expect(st.spike).toBe(false);
  });
});

describe("Daniels–Gilbert: VDOT 55 (tabela Danielsa)", () => {
  it("VDOT 55 → 5K 18:22, 10K 38:09 (tolerancja 5 s na zaokrąglenia tabeli)", () => {
    // 18:22 = 1102 s, 38:09 = 2289 s
    expect(Math.abs(timeForFitnessIndex(55, 5)! - 1102)).toBeLessThanOrEqual(5);
    expect(Math.abs(timeForFitnessIndex(55, 10)! - 2289)).toBeLessThanOrEqual(5);
  });
});
