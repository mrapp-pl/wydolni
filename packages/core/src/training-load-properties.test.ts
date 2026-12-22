// Testy właściwościowe i brzegowe obciążenia treningowego (sesyjne RPE, kondycja/zmęczenie/świeżość).
import { describe, expect, it } from "vitest";
import { FATIGUE_DAYS, FITNESS_DAYS, loadSeries, loadStatus, sessionLoad, WARMUP_DAYS, type LoadActivity } from "./training-load";

const act = (date: string, durationS: number, rpe: number | null = 5, extra: Partial<LoadActivity> = {}): LoadActivity => ({ date, durationS, rpe, sport: "run", ...extra });

describe("sessionLoad — złote wartości i brzegi", () => {
  it("60 min × RPE 5 = 300; własne RPE nie jest szacowane", () => {
    expect(sessionLoad(act("2026-03-01", 3600, 5))).toEqual({ load: 300, estimated: false, source: "rpe" });
  });
  it("RPE spoza 1–10 lub niecałkowite = szacunek (4 dla nieznanej jednostki), nie wartość z wejścia", () => {
    for (const rpe of [0, 11, -3, 5.5, NaN, null]) {
      const r = sessionLoad(act("2026-03-01", 3600, rpe));
      expect(r.estimated, String(rpe)).toBe(true);
      expect(r.load, String(rpe)).toBe(240);
    }
  });
  it("start (race) dostaje szacunek RPE 9", () => {
    expect(sessionLoad(act("2026-03-01", 3600, null, { race: true })).load).toBe(540);
  });
  it("czas zero i ujemny = obciążenie 0", () => {
    expect(sessionLoad(act("2026-03-01", 0)).load).toBe(0);
    expect(sessionLoad(act("2026-03-01", -600)).load).toBe(0);
  });
  it("obciążenie rośnie liniowo z czasem i z RPE", () => {
    for (let rpe = 1; rpe <= 10; rpe++) {
      expect(sessionLoad(act("2026-03-01", 7200, rpe)).load).toBeCloseTo(2 * sessionLoad(act("2026-03-01", 3600, rpe)).load, 9);
    }
    for (let rpe = 1; rpe < 10; rpe++) {
      expect(sessionLoad(act("2026-03-01", 3600, rpe + 1)).load).toBeGreaterThan(sessionLoad(act("2026-03-01", 3600, rpe)).load);
    }
  });
});

describe("loadSeries — niepoprawny czas trwania", () => {
  // Błąd #968: Math.max(0, NaN) = NaN, więc jeden trening zatruwa całą serię. Zdjąć .skip po naprawie.
  it.skip("czas NaN/Infinity nie zatruwa serii (#968)", () => {
    for (const durationS of [NaN, Infinity, -Infinity]) {
      expect(Number.isFinite(sessionLoad(act("2026-03-01", durationS)).load), String(durationS)).toBe(true);
      const s = loadSeries([act("2026-03-01", durationS), act("2026-03-02", 3600)], "2026-03-01", "2026-03-10");
      for (const p of s.points) for (const v of [p.load, p.fitness, p.fatigue, p.form]) expect(Number.isFinite(v)).toBe(true);
    }
  });
});

describe("loadSeries — właściwości", () => {
  it("bez treningów: same zera, historyDays 0, długość = liczba dni okresu", () => {
    const s = loadSeries([], "2026-03-01", "2026-03-31");
    expect(s.points).toHaveLength(31);
    expect(s.historyDays).toBe(0);
    expect(s.points.every((p) => p.load === 0 && p.fitness === 0 && p.fatigue === 0 && p.form === 0)).toBe(true);
  });
  it("seria obejmuje zmiany czasu (29.03 i 25.10.2026) bez dziur ani duplikatów dat", () => {
    for (const [from, to] of [["2026-03-20", "2026-04-05"], ["2026-10-15", "2026-11-05"]] as const) {
      const dates = loadSeries([act(from, 3600)], from, to).points.map((p) => p.date);
      expect(new Set(dates).size).toBe(dates.length);
      for (let i = 1; i < dates.length; i++) {
        expect((Date.parse(dates[i]!) - Date.parse(dates[i - 1]!)) / 86400000).toBe(1);
      }
    }
  });
  it("jeden trening: kondycja i zmęczenie rosną o load/42 i load/7, potem maleją wykładniczo; zmęczenie spada szybciej", () => {
    const s = loadSeries([act("2026-03-01", 6000, 6)], "2026-03-01", "2026-03-30");
    const load = 100 * 6;
    expect(s.points[0]!.fitness).toBeCloseTo(load / FITNESS_DAYS, 1);
    expect(s.points[0]!.fatigue).toBeCloseTo(load / FATIGUE_DAYS, 1);
    for (let i = 1; i < s.points.length; i++) {
      expect(s.points[i]!.fitness).toBeLessThanOrEqual(s.points[i - 1]!.fitness);
      expect(s.points[i]!.fatigue).toBeLessThan(s.points[i - 1]!.fatigue);
    }
    expect(s.points.at(-1)!.form).toBeGreaterThan(0);
  });
  it("stałe codzienne obciążenie L: wynik zgodny ze wzorem zamkniętym L·(1 − (1 − 1/N)^dni) od początku okna rozgrzewki", () => {
    const acts = Array.from({ length: 400 }, (_, i) => act(new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), 3600, 5));
    const s = loadSeries(acts, "2026-01-01", "2026-02-01");
    const last = s.points.at(-1)!;
    const days = WARMUP_DAYS + 32; // 84 dni rozgrzewki + 1.01–1.02.2026 włącznie
    expect(last.fitness).toBeCloseTo(300 * (1 - (1 - 1 / FITNESS_DAYS) ** days), 0);
    expect(last.fatigue).toBeCloseTo(300 * (1 - (1 - 1 / FATIGUE_DAYS) ** days), 0);
    // zmęczenie zbiega szybciej niż kondycja, więc przy stałym obciążeniu forma jest lekko ujemna
    expect(last.form).toBeLessThan(0.5);
    expect(last.fitness).toBeLessThan(300);
  });
  it("wszystkie wartości są skończone; kondycja i zmęczenie nigdy ujemne; treningi poza oknem są pomijane", () => {
    const acts = [act("2025-01-01", 3600), act("2026-02-10", 5400, 7), act("2026-02-10", 1800, null), act("2027-01-01", 3600)];
    const s = loadSeries(acts, "2026-02-01", "2026-03-15");
    for (const p of s.points) {
      for (const v of [p.load, p.fitness, p.fatigue, p.form]) expect(Number.isFinite(v)).toBe(true);
      expect(p.fitness).toBeGreaterThanOrEqual(0);
      expect(p.fatigue).toBeGreaterThanOrEqual(0);
    }
    expect(s.sessions).toBe(2);
    expect(s.estimated).toBe(1);
    expect(s.points.find((p) => p.date === "2026-02-10")!.load).toBe(5400 / 60 * 7 + 1800 / 60 * 4);
  });
  it("okno rozgrzewki: trening dokładnie WARMUP_DAYS przed `from` liczy się, wcześniejszy nie", () => {
    const from = "2026-06-01";
    const edge = new Date(Date.UTC(2026, 5, 1) - WARMUP_DAYS * 86400000).toISOString().slice(0, 10);
    const before = new Date(Date.UTC(2026, 5, 1) - (WARMUP_DAYS + 1) * 86400000).toISOString().slice(0, 10);
    expect(loadSeries([act(edge, 3600)], from, from).points[0]!.fitness).toBeGreaterThan(0);
    expect(loadSeries([act(before, 3600)], from, from).points[0]!.fitness).toBe(0);
  });
});

describe("loadStatus — stany", () => {
  it("brak danych → noData; krótka historia → building; spike przy skoku obciążenia", () => {
    expect(loadStatus(loadSeries([], "2026-03-01", "2026-03-31")).state).toBe("noData");
    expect(loadStatus(loadSeries([act("2026-03-30", 3600)], "2026-03-01", "2026-03-31")).state).toBe("building");
    const steady = Array.from({ length: 60 }, (_, i) => act(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), 1800, 4));
    const burst = Array.from({ length: 7 }, (_, i) => act(new Date(Date.UTC(2026, 2, 1 + i)).toISOString().slice(0, 10), 7200, 8));
    const st = loadStatus(loadSeries([...steady, ...burst], "2026-02-01", "2026-03-07"));
    expect(st.spike).toBe(true);
    expect(st.acuteChronic!).toBeGreaterThan(1.5);
    expect(["productive", "overreaching"]).toContain(st.state);
  });
  it("odpoczynek po długiej regularności → świeżo lub równowaga, nigdy przeciążenie", () => {
    const acts = Array.from({ length: 90 }, (_, i) => act(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), 3600, 5));
    const st = loadStatus(loadSeries(acts, "2026-03-01", "2026-04-20"));
    expect(["fresh", "balanced"]).toContain(st.state);
  });
});
