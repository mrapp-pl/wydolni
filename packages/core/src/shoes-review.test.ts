import { describe, expect, it } from "vitest";
import { shoeReplacementForecast } from "./shoes";

// Przegląd #964: shoeReplacementForecast — brzegi, błędne daty, NaN/Infinity.
describe("shoeReplacementForecast (przegląd #964)", () => {
  const ok = { currentKm: 100, weeklyKm: 30, today: "2026-11-30" };

  it("dokładnie na limicie → reached, 0 tygodni, dziś", () => {
    expect(shoeReplacementForecast({ ...ok, currentKm: 650 })).toMatchObject({ remainingKm: 0, weeks: 0, date: "2026-11-30", reached: true });
  });
  it("1 km przed limitem → jeszcze nie osiągnięty, data po dzisiejszej", () => {
    const f = shoeReplacementForecast({ ...ok, currentKm: 649 })!;
    expect(f.reached).toBe(false);
    expect(f.remainingKm).toBe(1);
    expect(f.date > "2026-11-30").toBe(true);
  });
  it("NaN i Infinity w dowolnym polu liczbowym → null", () => {
    expect(shoeReplacementForecast({ ...ok, currentKm: NaN })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, weeklyKm: NaN })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, weeklyKm: Infinity })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, currentKm: Infinity })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, limitKm: NaN })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, limitKm: -5 })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, weeklyKm: -10 })).toBeNull();
  });
  it("zły format daty → null", () => {
    for (const today of ["", "2026-1-5", "30.11.2026", "2026-11-30T10:00:00Z", " 2026-11-30"]) {
      expect(shoeReplacementForecast({ ...ok, today }), today).toBeNull();
    }
  });
  it("nieistniejąca data kalendarzowa nie daje śmieci (null albo poprawna data)", () => {
    const f = shoeReplacementForecast({ ...ok, today: "2026-13-45" });
    if (f !== null) expect(f.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("bardzo mały kilometraż tygodniowy: prognoza powyżej 10 lat → null (#1125)", () => {
    expect(shoeReplacementForecast({ ...ok, currentKm: 100, weeklyKm: 0.5 })).toBeNull();
  });
  it("przejście przez 29 lutego roku przestępnego", () => {
    const f = shoeReplacementForecast({ currentKm: 0, weeklyKm: 7, limitKm: 7, today: "2028-02-22" })!;
    expect(f.date).toBe("2028-02-29");
  });
  it("nie mutuje wejścia; currentKm = 0 → pełny limit", () => {
    const input = { currentKm: 0, weeklyKm: 50, today: "2026-11-30" };
    const copy = { ...input };
    const f = shoeReplacementForecast(input)!;
    expect(input).toEqual(copy);
    expect(f.remainingKm).toBe(650);
    expect(f.weeks).toBe(13);
  });
});
