import { describe, expect, it } from "vitest";
import { GENERIC_FOODS, genericFood } from "./generic-foods";
import { scaleFood } from "./meals";

describe("produkty podstawowe (USDA)", () => {
  it("ok. 200 produktów, kody i nazwy unikalne, kody stabilne (małe litery i myślniki)", () => {
    expect(GENERIC_FOODS.length).toBeGreaterThanOrEqual(180);
    expect(new Set(GENERIC_FOODS.map((f) => f.code)).size).toBe(GENERIC_FOODS.length);
    expect(new Set(GENERIC_FOODS.map((f) => f.name)).size).toBe(GENERIC_FOODS.length);
    expect(new Set(GENERIC_FOODS.map((f) => f.fdcId)).size).toBe(GENERIC_FOODS.length);
    for (const f of GENERIC_FOODS) expect(f.code).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("wartości w granicach bazy danych (na 100 g)", () => {
    for (const f of GENERIC_FOODS) {
      expect(f.kcal, f.code).toBeGreaterThanOrEqual(0);
      expect(f.kcal, f.code).toBeLessThanOrEqual(900);
      expect(f.proteinG + f.carbsG + f.fatG, f.code).toBeLessThanOrEqual(101);
      if (f.pieceG !== null) expect(f.pieceG, f.code).toBeGreaterThan(0);
      if (f.pieceG !== null) expect(f.pieceG, f.code).toBeLessThanOrEqual(400);
    }
  });

  it("kalorie zgodne z makro (Atwater 4/4/9) — wyłapuje pomyloną kolumnę albo wiersz", () => {
    // Alkohol ma 7 kcal/g, którego nie ma w makro (piwo, wino); kakao USDA liczy własnymi, niskimi współczynnikami.
    // Pozostałe produkty też mają współczynniki zależne od produktu (np. kwasy w cytrusach), stąd tolerancja 25%.
    const alcohol = new Set(["piwo", "wino-czerwone", "kakao"]);
    for (const f of GENERIC_FOODS) {
      if (alcohol.has(f.code) || f.kcal < 20) continue;
      // Błonnik raz liczy się do energii, raz nie — przyjmujemy bliższy z dwóch wyników.
      const gross = 4 * f.proteinG + 4 * f.carbsG + 9 * f.fatG;
      const net = gross - 4 * Math.min(f.carbsG, f.fiberG ?? 0);
      const off = Math.min(Math.abs(gross - f.kcal), Math.abs(net - f.kcal)) / f.kcal;
      expect(off, `${f.code}: ${f.kcal} kcal vs ${Math.round(net)}–${Math.round(gross)}`).toBeLessThan(0.25);
    }
  });

  it("znane wartości z USDA i przeliczenie na porcję przez scaleFood", () => {
    const banan = genericFood("banan")!;
    expect(banan).toMatchObject({ name: "Banan", kcal: 89, pieceG: 118, fdcId: 173944 });
    expect(scaleFood(banan, banan.pieceG!).kcal).toBeCloseTo(105, 0);
    expect(genericFood("ryz-bialy")).toMatchObject({ kcal: 130, carbsG: 28.2 });
    expect(genericFood("jajko")).toMatchObject({ pieceG: 50 });
    expect(genericFood("nie-ma")).toBeNull();
  });
});
