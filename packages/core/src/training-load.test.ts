import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { estimateRpe, rpeAfterPick, loadSeries, loadStatus, runLoadStatus, sessionLoad, type LoadActivity } from "./training-load";

const run = (date: string, min: number, rpe: number | null, unitCode: string | null = null): LoadActivity => ({
  date,
  durationS: min * 60,
  rpe,
  sport: "run",
  unitCode,
});

describe("sesyjne RPE", () => {
  it("minuty × RPE; bez oceny szacunek z rodzaju treningu", () => {
    expect(sessionLoad(run("2026-11-01", 60, 5))).toEqual({ load: 300, estimated: false, source: "rpe" });
    expect(sessionLoad(run("2026-11-01", 60, null, "V2"))).toEqual({ load: 420, estimated: true, source: "guess" });
    expect(sessionLoad(run("2026-11-01", 30, 11))).toEqual({ load: 120, estimated: true, source: "guess" });
    expect(estimateRpe({ unitCode: "D2" })).toBe(5);
    expect(estimateRpe({ unitCode: "E1" })).toBe(3);
    expect(estimateRpe({ race: true })).toBe(9);
    expect(estimateRpe({})).toBe(4);
  });
});

describe("loadSeries i loadStatus", () => {
  // 12 tygodni: 5 treningów po 50 min RPE 5 w tygodniu (pon–pt)
  const end = "2026-11-15";
  const steady: LoadActivity[] = [];
  for (let d = 0; d < 84; d++) {
    const date = addDays(end, -d);
    if (new Date(`${date}T12:00:00Z`).getUTCDay() % 6 !== 0) steady.push(run(date, 50, 5));
  }

  it("stałe obciążenie: kondycja ≈ zmęczenie, świeżość bliska zera → równowaga", () => {
    const s = loadSeries(steady, addDays(end, -27), end);
    expect(s.points).toHaveLength(28);
    expect(s.sessions).toBe(20);
    expect(s.estimated).toBe(0);
    const status = loadStatus(s);
    expect(status.fitness).toBeGreaterThan(120);
    expect(["balanced", "fresh"]).toContain(status.state);
    expect(status.spike).toBe(false);
  });

  it("nagły blok ciężkich treningów: zmęczenie rośnie szybciej, świeżość spada, skok obciążenia", () => {
    const hard = [...steady];
    for (let d = 0; d < 7; d++) hard.push(run(addDays(end, -d), 90, 8));
    const status = loadStatus(loadSeries(hard, addDays(end, -27), end));
    expect(status.fatigue).toBeGreaterThan(status.fitness);
    expect(["productive", "overreaching"]).toContain(status.state);
    expect(status.spike).toBe(true);
    expect(status.rampPct).toBeGreaterThan(0);
  });

  it("odpoczynek po treningu: świeżość dodatnia; mało historii → budowanie; brak danych", () => {
    const rested = steady.filter((a) => a.date < addDays(end, -9));
    expect(loadStatus(loadSeries(rested, addDays(end, -27), end)).state).toBe("fresh");
    const short = [run(addDays(end, -3), 40, 6), run(end, 40, 6)];
    expect(loadStatus(loadSeries(short, addDays(end, -27), end)).state).toBe("building");
    expect(loadStatus(loadSeries([], addDays(end, -27), end)).state).toBe("noData");
  });
});

describe("niepoprawny czas treningu (#968, #890)", () => {
  it("NaN i ±Infinity liczą się jak 0 i nie zatruwają serii", () => {
    for (const durationS of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(sessionLoad({ date: "2026-03-01", durationS, rpe: 5, sport: "run" }).load).toBe(0);
    }
    const series = loadSeries(
      [
        { date: "2026-03-01", durationS: Number.NaN, rpe: 5, sport: "run" },
        { date: "2026-03-02", durationS: 3600, rpe: 5, sport: "run" },
      ],
      "2026-03-01",
      "2026-03-04",
    );
    for (const p of series.points) {
      expect(Number.isFinite(p.fitness) && Number.isFinite(p.fatigue) && Number.isFinite(p.form)).toBe(true);
    }
  });
});

describe("runLoadStatus", () => {
  const TODAY = "2026-12-06";

  it("is noData without runs", () => {
    expect(runLoadStatus([], TODAY).state).toBe("noData");
  });

  it("flags a spike after a sudden hard week on top of light running", () => {
    const light = Array.from({ length: 10 }, (_, i) => ({ date: addDays(TODAY, -60 + i * 3), durationS: 1800 }));
    const hard = Array.from({ length: 6 }, (_, i) => ({ date: addDays(TODAY, -i), durationS: 7200 }));
    const status = runLoadStatus([...light, ...hard], TODAY);
    expect(status.spike).toBe(true);
  });

  it("does not flag steady running", () => {
    const steady = Array.from({ length: 40 }, (_, i) => ({ date: addDays(TODAY, -i * 2), durationS: 3000 }));
    const status = runLoadStatus(steady, TODAY);
    expect(status.spike).toBe(false);
    expect(status.state).not.toBe("noData");
  });
});

describe("rpeAfterPick", () => {
  it("wybiera wartość i zmienia ją na inną", () => {
    expect(rpeAfterPick(null, 6)).toBe(6);
    expect(rpeAfterPick(6, 8)).toBe(8);
  });
  it("ponowne dotknięcie czyści ocenę", () => {
    expect(rpeAfterPick(6, 6)).toBeNull();
  });
  it("wartość spoza 1–10 niczego nie zmienia", () => {
    expect(rpeAfterPick(5, 0)).toBe(5);
    expect(rpeAfterPick(5, 11)).toBe(5);
    expect(rpeAfterPick(null, 2.5)).toBeNull();
  });
});
