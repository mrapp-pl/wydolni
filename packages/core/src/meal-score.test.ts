import { describe, expect, it } from "vitest";
import { dayQuality, dayScore, fiberStatus, isBeforeQualityMeal, mealBalanceNotes, mealScore, sugarStatus } from "./meal-score";
import { scaleExtras, scaleFood, sumExtras, sumNutrients } from "./meals";

// Produkty na 100 g (wartości typowe z etykiet / tabel).
type P = { kcal: number; proteinG: number; carbsG: number; fatG: number; sugarG: number; fiberG: number; saltG: number; nova: number; gi: number | null };
const chicken: P = { kcal: 110, proteinG: 23, carbsG: 0, fatG: 1.5, sugarG: 0, fiberG: 0, saltG: 0.2, nova: 1, gi: null };
const rice: P = { kcal: 350, proteinG: 7, carbsG: 78, fatG: 0.7, sugarG: 0.2, fiberG: 1.3, saltG: 0, nova: 1, gi: 73 };
const broccoli: P = { kcal: 34, proteinG: 2.8, carbsG: 7, fatG: 0.4, sugarG: 1.7, fiberG: 2.6, saltG: 0.08, nova: 1, gi: 15 };
const chocolate: P = { kcal: 540, proteinG: 7, carbsG: 57, fatG: 31, sugarG: 50, fiberG: 3, saltG: 0.2, nova: 4, gi: 45 };
const bread: P = { kcal: 260, proteinG: 8, carbsG: 50, fatG: 3, sugarG: 4, fiberG: 2.5, saltG: 1.2, nova: 3, gi: 75 };
// USDA SR Legacy (jak w bazie produktów podstawowych)
const banana: P = { kcal: 89, proteinG: 1.1, carbsG: 22.8, fatG: 0.3, sugarG: 12.2, fiberG: 2.6, saltG: 0, nova: 1, gi: 51 };
const grapes: P = { kcal: 69, proteinG: 0.7, carbsG: 18.1, fatG: 0.2, sugarG: 15.5, fiberG: 0.9, saltG: 0.01, nova: 1, gi: 59 };
const orangeJuice: P = { kcal: 45, proteinG: 0.7, carbsG: 10.4, fatG: 0.2, sugarG: 8.4, fiberG: 0.2, saltG: 0, nova: 1, gi: 50 };
const yogurt: P = { kcal: 61, proteinG: 3.5, carbsG: 4.7, fatG: 3.3, sugarG: 4.7, fiberG: 0, saltG: 0.12, nova: 1, gi: 35 };
const chips: P = { kcal: 532, proteinG: 6.4, carbsG: 53.8, fatG: 34, sugarG: 0.3, fiberG: 3.1, saltG: 1.32, nova: 4, gi: 56 };
const jam: P = { kcal: 250, proteinG: 0.4, carbsG: 60, fatG: 0.1, sugarG: 55, fiberG: 1, saltG: 0, nova: 3, gi: 65 };


function meal(parts: [P, number][], beforeQuality = false) {
  const n = sumNutrients(parts.map(([p, g]) => scaleFood(p, g)));
  const x = sumExtras(parts.map(([p, g]) => scaleExtras(p, g)));
  return mealScore({
    ...n,
    ...x,
    beforeQuality,
    items: parts.map(([p, g]) => {
      const f = scaleFood(p, g);
      const e = scaleExtras(p, g);
      return { kcal: f.kcal, novaGroup: p.nova, glycemicIndex: p.gi, carbsG: f.carbsG, proteinG: f.proteinG, sugarG: e.sugarG, fiberG: e.fiberG };
    }),
  });
}

const codes = (s: ReturnType<typeof mealScore>) => s?.reasons.map((r) => r.code) ?? [];

describe("mealScore", () => {
  it("kurczak, ryż i brokuł: pełnowartościowe białko, warzywa, mało przetworzone → 9–10", () => {
    const s = meal([
      [chicken, 150],
      [rice, 80],
      [broccoli, 200],
    ]);
    expect(s?.score).toBeGreaterThanOrEqual(9);
    expect(codes(s)).toEqual(expect.arrayContaining(["proteinHigh", "fiberHigh", "unprocessed"]));
  });

  it("tabliczka czekolady: cukier, tłuszcz, ultraprzetworzona, mało białka → 1–4", () => {
    const s = meal([[chocolate, 100]]);
    expect(s?.score).toBeLessThanOrEqual(4);
    expect(codes(s)).toEqual(expect.arrayContaining(["proteinLow", "processed", "sugarHigh", "fatHigh"]));
  });

  it("wyjątek: pieczywo pszenne z dżemem przed akcentem nie traci za błonnik, IG i cukier", () => {
    const parts: [P, number][] = [
      [bread, 120],
      [jam, 40],
    ];
    const normal = meal(parts);
    const pre = meal(parts, true);
    expect(pre!.score).toBeGreaterThan(normal!.score);
    expect(codes(pre)).not.toEqual(expect.arrayContaining(["fiberLow"]));
    expect(codes(pre)).not.toContain("highGi");
    expect(codes(pre)).not.toContain("sugarHigh");
    expect(codes(pre)).toContain("preWorkout");
    expect(codes(normal)).toEqual(expect.arrayContaining(["highGi", "sugarHigh"]));
  });

  it("brak danych o cukrach, błonniku i sodzie nie zmienia oceny", () => {
    const s = mealScore({ kcal: 500, proteinG: 30, carbsG: 50, fatG: 18, sugarG: null, fiberG: null, sodiumMg: null });
    expect(s).toEqual({ score: 7, reasons: [{ code: "proteinHigh", effect: 2 }] });
  });

  it("cukry mleka przy dużym udziale białka (skyr) obniżają ocenę najwyżej o 1", () => {
    const skyr = { kcal: 120, proteinG: 11.3, carbsG: 12, fatG: 3, sugarG: 12, fiberG: 0, sodiumMg: 78 };
    expect(mealScore(skyr)?.reasons).toContainEqual({ code: "sugarHigh", effect: -1 });
    const juice = { kcal: 120, proteinG: 1, carbsG: 28, fatG: 0, sugarG: 26, fiberG: 0, sodiumMg: 5 };
    expect(mealScore(juice)?.reasons).toContainEqual({ code: "sugarHigh", effect: -2 });
  });

  it("dużo sodu obniża ocenę", () => {
    const base = { kcal: 600, proteinG: 30, carbsG: 60, fatG: 20, sugarG: 5, fiberG: 4 };
    expect(mealScore({ ...base, sodiumMg: 600 })!.score - mealScore({ ...base, sodiumMg: 1800 })!.score).toBe(2);
    expect(codes(mealScore({ ...base, sodiumMg: 1000 }))).toContain("sodiumHigh");
  });

  it("owoc jako przekąska: cukier z całego owocu i brak białka nie obniżają oceny (banan 7, winogrona 6)", () => {
    const b = meal([[banana, 118]]);
    expect(b?.score).toBe(7);
    expect(codes(b)).toEqual(["fiberOk", "unprocessed", "sugarNatural"]);
    expect(meal([[grapes, 150]])?.score).toBe(6);
  });

  it("sok to cukier wolny (jak w definicji WHO), jogurt naturalny nie; chipsy dalej nisko", () => {
    expect(codes(meal([[orangeJuice, 250]]))).toContain("sugarHigh");
    const y = meal([[yogurt, 200], [banana, 118]]);
    expect(codes(y)).not.toContain("sugarHigh");
    expect(y!.score).toBeGreaterThanOrEqual(7);
    expect(meal([[chips, 50]])?.score).toBeLessThanOrEqual(2);
  });

  it("dżem z produktu NOVA 3 i nieznane NOVA liczymy jako cukier wolny", () => {
    expect(codes(meal([[jam, 40]]))).toContain("sugarHigh");
    const unknown = mealScore({ kcal: 105, proteinG: 1.3, carbsG: 27, fatG: 0.4, sugarG: 14.4, fiberG: 3.1, sodiumMg: 1 });
    expect(unknown?.reasons.map((r) => r.code)).toContain("sugarHigh");
  });

  it("za mały posiłek (kawa) nie ma oceny; skala zawsze 1–10", () => {
    expect(mealScore({ kcal: 20, proteinG: 1, carbsG: 2, fatG: 1, sugarG: 2, fiberG: 0, sodiumMg: 0 })).toBeNull();
    const worst = mealScore({
      kcal: 1000,
      proteinG: 5,
      carbsG: 100,
      fatG: 60,
      sugarG: 90,
      fiberG: 0,
      sodiumMg: 3000,
      items: [{ kcal: 1000, novaGroup: 4, glycemicIndex: 90, carbsG: 100 }],
    });
    expect(worst?.score).toBe(1);
  });
});

describe("isBeforeQualityMeal", () => {
  it("przed treningiem i w trakcie w dzień akcentu, długiego i startu; śniadanie tylko w dzień startu", () => {
    expect(isBeforeQualityMeal("pre_workout", "quality")).toBe(true);
    expect(isBeforeQualityMeal("during_workout", "long")).toBe(true);
    expect(isBeforeQualityMeal("breakfast", "race")).toBe(true);
    expect(isBeforeQualityMeal("breakfast", "quality")).toBe(false);
    expect(isBeforeQualityMeal("pre_workout", "easy")).toBe(false);
    expect(isBeforeQualityMeal("lunch", "race")).toBe(false);
  });
});

describe("dayScore", () => {
  it("średnia ważona kcal, bez posiłków bez oceny", () => {
    expect(
      dayScore([
        { kcal: 600, score: 9 },
        { kcal: 200, score: 3 },
        { kcal: 30, score: null },
      ]),
    ).toBe(7.5);
    expect(dayScore([{ kcal: 30, score: null }])).toBeNull();
    expect(dayScore([])).toBeNull();
  });
});

describe("jakość dnia", () => {
  it("sód: ostrzeżenie > 2300 mg, alarm > 4000 mg; brakujące wpisy liczone osobno", () => {
    const q = dayQuality([
      { kcal: 500, sugarG: 10, fiberG: 8, sodiumMg: 1500 },
      { kcal: 700, sugarG: 20, fiberG: 6, sodiumMg: 1000 },
      { kcal: 300, sugarG: null, fiberG: null, sodiumMg: null },
    ]);
    expect(q.sodiumMg).toEqual({ value: 2500, status: "warning", missing: 1, known: 2 });
    expect(q.fiberG).toEqual({ value: 14, status: "low", missing: 1, known: 2 });
    // bez żadnej wartości: known = 0 (ekran pokazuje „brak danych”, nie „w normie”)
    expect(dayQuality([{ kcal: 400, sugarG: null, fiberG: null, sodiumMg: null }]).sodiumMg).toEqual({ value: 0, status: "ok", missing: 1, known: 0 });
    expect(q.sugarG.status).toBe("ok");
    expect(dayQuality([{ kcal: 2000, sugarG: 0, fiberG: 30, sodiumMg: 4100 }]).sodiumMg.status).toBe("alert");
  });

  it("cukry jako udział kcal: > 15% ostrzeżenie, > 25% alarm; błonnik ≥ 30 g", () => {
    expect(sugarStatus(60, 2000)).toBe("ok");
    expect(sugarStatus(90, 2000)).toBe("warning");
    expect(sugarStatus(140, 2000)).toBe("alert");
    expect(fiberStatus(30)).toBe("ok");
    expect(fiberStatus(29.9)).toBe("low");
  });
});

describe("mealBalanceNotes", () => {
  it("returns nothing when there is no score", () => {
    expect(mealBalanceNotes(null)).toEqual([]);
  });

  it("keeps informative reasons and drops silent zero-effect ones, without duplicates", () => {
    const notes = mealBalanceNotes({
      score: 7,
      reasons: [
        { code: "proteinHigh", effect: 2 },
        { code: "fiberLow", effect: -1 },
        { code: "sugarNatural", effect: 0 },
        { code: "preWorkout", effect: 0 },
        { code: "proteinHigh", effect: 2 },
      ],
    });
    expect(notes).toEqual(["proteinHigh", "fiberLow", "sugarNatural", "preWorkout"]);
  });

  it("never exposes the number", () => {
    const notes = mealBalanceNotes({ score: 3, reasons: [{ code: "processed", effect: -2 }] });
    expect(notes).toEqual(["processed"]);
  });
});
