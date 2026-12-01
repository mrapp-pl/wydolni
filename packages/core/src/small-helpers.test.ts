// Bezpośrednie testy małych helperów, które dotąd były sprawdzane tylko pośrednio.
import { describe, expect, it } from "vitest";
import { isRunLike, warsawOffsetMinutes, type ActivitySport } from "./activity-model";
import { ageInYear, isAllowedBirthYear } from "./athlete";
import { startOfMonth } from "./calendar";
import { scaleNutrients } from "./meals";
import { sustainableVo2Fraction } from "./paces";
import { sha256HexBytes } from "./sha256";

describe("warsawOffsetMinutes", () => {
  it("zimą 60, latem 120 minut", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 0, 15, 12))).toBe(60);
    expect(warsawOffsetMinutes(Date.UTC(2026, 6, 15, 12))).toBe(120);
    expect(warsawOffsetMinutes(Date.UTC(2026, 11, 31, 23, 59))).toBe(60);
  });
  it("przełączenie o 01:00 UTC w ostatnią niedzielę marca (29.03.2026) i października (25.10.2026)", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 2, 29, 0, 59, 59))).toBe(60);
    expect(warsawOffsetMinutes(Date.UTC(2026, 2, 29, 1, 0, 0))).toBe(120);
    expect(warsawOffsetMinutes(Date.UTC(2026, 9, 25, 0, 59, 59))).toBe(120);
    expect(warsawOffsetMinutes(Date.UTC(2026, 9, 25, 1, 0, 0))).toBe(60);
  });
});

describe("isRunLike", () => {
  it("bieg, trail, bieżnia, marsz i wędrówka to „biegowe”; reszta nie", () => {
    const runLike: ActivitySport[] = ["run", "trail_run", "treadmill", "walk", "hike"];
    const other: ActivitySport[] = ["ride", "swim", "strength", "other"];
    for (const s of runLike) expect(isRunLike(s)).toBe(true);
    for (const s of other) expect(isRunLike(s)).toBe(false);
  });
});

describe("startOfMonth", () => {
  it("zwraca pierwszy dzień miesiąca", () => {
    expect(startOfMonth("2026-11-30")).toBe("2026-11-01");
    expect(startOfMonth("2024-02-29")).toBe("2024-02-01");
    expect(startOfMonth("2026-01-01")).toBe("2026-01-01");
  });
});

describe("ageInYear / isAllowedBirthYear", () => {
  it("wiek to różnica lat", () => {
    expect(ageInYear(1990, 2026)).toBe(36);
    expect(ageInYear(2026, 2026)).toBe(0);
  });
  it("konto od 16 lat i rok urodzenia nie starszy niż 100 lat", () => {
    expect(isAllowedBirthYear(2010, 2026)).toBe(true);
    expect(isAllowedBirthYear(2011, 2026)).toBe(false);
    expect(isAllowedBirthYear(1926, 2026)).toBe(true);
    expect(isAllowedBirthYear(1925, 2026)).toBe(false);
    expect(isAllowedBirthYear(1990.5, 2026)).toBe(false);
  });
});

describe("scaleNutrients", () => {
  const base = { kcal: 100, proteinG: 10, carbsG: 20, fatG: 5 };
  it("skaluje wszystkie składniki", () => {
    expect(scaleNutrients(base, 2)).toEqual({ kcal: 200, proteinG: 20, carbsG: 40, fatG: 10 });
    expect(scaleNutrients(base, 1)).toEqual(base);
  });
  it("ujemny, zerowy i nieskończony współczynnik nie daje ujemnych ani NaN", () => {
    expect(scaleNutrients(base, 0)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
    expect(scaleNutrients(base, -3)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
    expect(scaleNutrients(base, Number.NaN)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
});

describe("sustainableVo2Fraction", () => {
  it("maleje z czasem trwania i zbliża się do 0,8", () => {
    const f = [5, 30, 60, 120, 600].map(sustainableVo2Fraction);
    for (let i = 1; i < f.length; i++) expect(f[i]!).toBeLessThan(f[i - 1]!);
    expect(f.at(-1)!).toBeCloseTo(0.8, 3);
  });
  it("zna wartości wzoru Danielsa–Gilberta (5 min ≈ 1,09; 60 min ≈ 0,89)", () => {
    expect(sustainableVo2Fraction(5)).toBeCloseTo(1.0915, 3);
    expect(sustainableVo2Fraction(60)).toBeCloseTo(0.888, 3);
  });
});

describe("sha256HexBytes", () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  it("zgadza się ze wzorcami NIST", () => {
    expect(sha256HexBytes(new Uint8Array())).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256HexBytes(enc("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256HexBytes(enc("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"))).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });
  it("zwraca 64 małe znaki hex", () => {
    expect(sha256HexBytes(new Uint8Array(1000).fill(255))).toMatch(/^[0-9a-f]{64}$/);
  });
});
