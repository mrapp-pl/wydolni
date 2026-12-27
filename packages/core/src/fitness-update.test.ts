import { describe, expect, it } from "vitest";
import type { BestEffort } from "./best-efforts";
import { syntheticSamples } from "./activity-fixtures";
import { allOutEffort, fitnessEfforts, suggestFitnessUpdate, type DatedEffort } from "./fitness-update";

const effort = (key: BestEffort["key"], durationS: number, confidence: BestEffort["confidence"] = "high"): BestEffort => {
  const distanceM = key === "5k" ? 5000 : key === "10k" ? 10000 : key === "30min" ? 7000 : 4000;
  return { key, distanceM, durationS, paceSPerKm: durationS / (distanceM / 1000), startS: 0, confidence };
};
const dated = (e: BestEffort, date = "2026-11-12"): DatedEffort => ({ effort: e, date });

describe("suggestFitnessUpdate", () => {
  it("poprawa: 5 km w 22:00 → T10K ok. 4:35/km, z uzasadnieniem", () => {
    const s = suggestFitnessUpdate([dated(effort("5k", 1320))], { t10kSPerKm: 300 });
    expect(s).not.toBeNull();
    expect(s!.direction).toBe("faster");
    expect(s!.suggestedT10kSPerKm).toBeCloseTo((1320 / 5) * 1.04, 5);
    expect(s!.reason).toContain("Twoje najlepsze 5 km z 12.11");
    expect(s!.reason).toContain("4:35/km");
    expect(s!.reason).toContain("5:00/km");
  });

  it("data w uzasadnieniu: dzień bez zera, jak w reszcie aplikacji", () => {
    const s = suggestFitnessUpdate([dated(effort("5k", 1320), "2026-11-02")], { t10kSPerKm: 300 });
    expect(s!.reason).toContain("Twoje najlepsze 5 km z 2.11");
  });

  it("pogorszenie powyżej progu: sugeruje wolniejsze T10K", () => {
    const s = suggestFitnessUpdate([{ ...dated(effort("10k", 3300)), allOut: true }], { t10kSPerKm: 300 });
    expect(s?.direction).toBe("slower");
    expect(s!.suggestedT10kSPerKm).toBeCloseTo(330, 5);
  });

  it("brak istotnej różnicy: null (poprawa < 2%, pogorszenie < 4%)", () => {
    expect(suggestFitnessUpdate([dated(effort("10k", 2950))], { t10kSPerKm: 300 })).toBeNull();
    expect(suggestFitnessUpdate([dated(effort("10k", 3100))], { t10kSPerKm: 300 })).toBeNull();
  });

  it("niska i średnia pewność: ignorowane", () => {
    expect(suggestFitnessUpdate([dated(effort("5k", 1200, "low")), dated(effort("5k", 1200, "medium"))], { t10kSPerKm: 300 })).toBeNull();
  });

  it("wybiera najlepszy wysiłek z kilku i pomija 20 min", () => {
    const s = suggestFitnessUpdate(
      [dated(effort("20min", 900), "2026-11-01"), dated(effort("5k", 1400), "2026-11-05"), dated(effort("5k", 1320), "2026-11-12")],
      { t10kSPerKm: 300 },
    );
    expect(s?.basis.date).toBe("2026-11-12");
  });

  it("brak wysiłków albo niepoprawny profil: null", () => {
    expect(suggestFitnessUpdate([], { t10kSPerKm: 300 })).toBeNull();
    expect(suggestFitnessUpdate([dated(effort("5k", 1320))], { t10kSPerKm: 0 })).toBeNull();
  });

  it("a slower window without an all-out effort says nothing about the form", () => {
    expect(suggestFitnessUpdate([dated(effort("10k", 3300))], { t10kSPerKm: 300 })).toBeNull();
  });

  it("a time window shows its distance, not its length twice", () => {
    const s = suggestFitnessUpdate([dated(effort("30min", 1800))], { t10kSPerKm: 300 });
    expect(s!.reason).toContain("Twoje najlepsze 30 min z 12.11 (7,00 km)");
  });
});

describe("allOutEffort", () => {
  const none = { rpe: null, avgHr: null, lthr: null, hrMax: null };
  it.each([
    [{ ...none, rpe: 9 }, true],
    [{ ...none, rpe: 8 }, false],
    [{ ...none, avgHr: 172, lthr: 172, hrMax: 190 }, true],
    [{ ...none, avgHr: 171, lthr: 172, hrMax: 190 }, false],
    [{ ...none, avgHr: 171, hrMax: 190 }, true],
    [{ ...none, avgHr: 170, hrMax: 190 }, false],
    [{ ...none, avgHr: 185 }, false],
    [none, false],
  ])("%o → %s", (input, expected) => {
    expect(allOutEffort(input)).toBe(expected);
  });
});

describe("fitnessEfforts", () => {
  const samples = syntheticSamples([{ durationS: 2400, speed: 3, hr: [144, 144] }], { withDistance: true });
  const base = { date: "2026-12-22", samples, rpe: 3, lthr: 172, hrMax: 190 };

  it("an easy run with a low heart rate is not all out", () => {
    const efforts = fitnessEfforts({ ...base, sport: "run" });
    expect(efforts.length).toBeGreaterThan(0);
    expect(efforts.every((e) => e.allOut === false)).toBe(true);
    expect(suggestFitnessUpdate(efforts, { t10kSPerKm: 270 })).toBeNull();
  });

  it("the heart rate counts inside the window", () => {
    expect(fitnessEfforts({ ...base, sport: "run", lthr: 140 }).every((e) => e.allOut === true)).toBe(true);
  });

  it("rides, walks and hikes give no efforts", () => {
    for (const sport of ["ride", "walk", "hike", "other"]) expect(fitnessEfforts({ ...base, sport })).toEqual([]);
  });
});
