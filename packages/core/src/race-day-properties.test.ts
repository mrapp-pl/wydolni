// Testy brzegowe i właściwościowe planu dnia startu: każda minuta doby jako godzina startu, wszystkie dystanse,
// przejście przez północ (kolacja dzień przed, pobudka po północy dla wczesnych startów).
import { describe, expect, it } from "vitest";
import { clockAt, parseClockTime, raceDayPlan } from "./race-day";

const pad = (n: number) => String(n).padStart(2, "0");
const DISTANCES = [5, 10, 21.0975, 42.195, 50, 100];

describe("clockAt — granice doby", () => {
  it("dla każdej minuty −3 dób…+3 doby daje poprawne HH:MM (00–23:00–59) i spójne przesunięcie dnia", () => {
    for (let m = -4320; m <= 4320; m++) {
      const c = clockAt(m);
      expect(c.time).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
      expect(c.dayOffset * 1440 + (parseClockTime(c.time) as number)).toBe(m);
    }
  });
  it("złote wartości: północ, 23:59, −1 min, 1440 min, −1440 min", () => {
    expect(clockAt(0)).toEqual({ time: "00:00", dayOffset: 0 });
    expect(clockAt(1439)).toEqual({ time: "23:59", dayOffset: 0 });
    expect(clockAt(-1)).toEqual({ time: "23:59", dayOffset: -1 });
    expect(clockAt(1440)).toEqual({ time: "00:00", dayOffset: 1 });
    expect(clockAt(-1440)).toEqual({ time: "00:00", dayOffset: -1 });
  });
  it("ułamki minut zaokrąglane do pełnej minuty bez „:60” i bez „24:00”", () => {
    for (const m of [59.5, 1439.5, -0.5, -0.4, 1439.9, 119.5, 1379.6]) {
      const c = clockAt(m);
      expect(c.time).not.toMatch(/:60$|^24:/);
      expect(c.time).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
    }
  });
});

describe("parseClockTime — brzegi", () => {
  it("akceptuje 0:00, 00:00, 23:59 i spacje po bokach", () => {
    expect(parseClockTime("0:00")).toBe(0);
    expect(parseClockTime("00:00")).toBe(0);
    expect(parseClockTime("23:59")).toBe(1439);
    expect(parseClockTime(" 9:05 ")).toBe(545);
  });
  it("odrzuca 24:00, 12:60, puste, bez dwukropka, ujemne i z sekundami", () => {
    for (const v of ["24:00", "12:60", "", "1200", "-1:00", "10:00:00", "ab:cd", "1:5"]) expect(parseClockTime(v)).toBeNull();
  });
});

describe("raceDayPlan — właściwości dla każdej minuty startu", () => {
  it("plan jest posortowany, kończy się startem o zadanej godzinie, ma poprawne godziny i spójne dayOffset", () => {
    for (let start = 0; start < 1440; start += 7) {
      for (const distanceKm of DISTANCES) {
        const startTime = `${pad(Math.floor(start / 60))}:${pad(start % 60)}`;
        const plan = raceDayPlan({ startTime, distanceKm, expectedS: distanceKm * 330 });
        const ctx = `start=${startTime} dystans=${distanceKm}`;
        expect(plan, ctx).not.toBeNull();
        const items = plan!;
        for (let i = 1; i < items.length; i++) expect(items[i]!.offsetMin, ctx).toBeGreaterThanOrEqual(items[i - 1]!.offsetMin);
        const last = items[items.length - 1]!;
        expect(last.kind, ctx).toBe("start");
        expect(last.time, ctx).toBe(startTime);
        expect(last.dayOffset, ctx).toBe(0);
        for (const it of items) {
          expect(it.time, ctx).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
          expect(it.offsetMin, ctx).toBeLessThanOrEqual(0);
          expect(it.dayOffset * 1440 + (parseClockTime(it.time) as number), `${ctx} ${it.kind}`).toBe(start + it.offsetMin);
        }
        // zawsze: pobudka przed pierwszym posiłkiem, rozgrzewka przed ustawieniem w strefie
        const idx = (k: string) => items.findIndex((x) => x.kind === k);
        expect(idx("wake"), ctx).toBeGreaterThanOrEqual(0);
        expect(idx("wake"), ctx).toBeLessThan(idx("breakfast"));
        expect(idx("warmup"), ctx).toBeLessThan(idx("corral"));
      }
    }
  });
  it("startowa godzina 00:00 i 23:59: kolacja/pobudka nie wypadają po starcie", () => {
    for (const startTime of ["00:00", "23:59"]) {
      const plan = raceDayPlan({ startTime, distanceKm: 42.195 })!;
      expect(plan.every((x) => x.offsetMin <= 0)).toBe(true);
    }
  });
  it("masa ciała: większa masa = nie mniej węglowodanów w śniadaniu; 0, ujemna i NaN = wartości domyślne", () => {
    const carbs = (w?: number) => raceDayPlan({ startTime: "10:00", distanceKm: 21.0975, weightKg: w })!.find((x) => x.kind === "breakfast")!.carbsG!;
    expect(carbs(90).max).toBeGreaterThanOrEqual(carbs(50).max);
    expect(carbs(0)).toEqual(carbs(undefined));
    expect(carbs(-70)).toEqual(carbs(undefined));
    expect(carbs(NaN)).toEqual(carbs(undefined));
  });
  it("dystans 0, ujemny, NaN → null; Infinity nie wywala funkcji", () => {
    for (const d of [0, -5, NaN]) expect(raceDayPlan({ startTime: "10:00", distanceKm: d })).toBeNull();
    expect(() => raceDayPlan({ startTime: "10:00", distanceKm: Infinity })).not.toThrow();
  });
  it("kawa: tylko gdy mg > 0; wartość zaokrąglona do całych mg", () => {
    const has = (mg?: number) => raceDayPlan({ startTime: "10:00", distanceKm: 10, coffeeCaffeineMg: mg })!.some((x) => x.kind === "coffee");
    expect(has(0)).toBe(false);
    expect(has(undefined)).toBe(false);
    expect(has(-50)).toBe(false);
    expect(has(95.4)).toBe(true);
    expect(raceDayPlan({ startTime: "10:00", distanceKm: 10, coffeeCaffeineMg: 95.4 })!.find((x) => x.kind === "coffee")!.caffeineMg).toBe(95);
  });
});
