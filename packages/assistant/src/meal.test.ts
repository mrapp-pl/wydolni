import { describe, expect, it } from "vitest";
import type { OffFood } from "@wydolni/core/off";
import {
  applyChoices,
  candidateId,
  candidateLabel,
  cleanRecognition,
  matchPrompt,
  MEAL_LIMITS,
  mealProposalSchema,
  mealRequestSchema,
  mergeCandidates,
  offQueries,
  type MealCandidate,
  type Recognition,
} from "./meal";

const off = (code: string, name: string, kcal: number, brand: string | null = null): MealCandidate => ({
  kind: "off",
  food: { code, name, brand, kcal, proteinG: 1, carbsG: 20, sugarG: 10, fatG: 0.3, fiberG: 2, saltG: 0, novaGroup: 1 } satisfies OffFood,
});
const own = (foodId: string, name: string, brand: string | null = null): MealCandidate => ({ kind: "own", foodId, name, brand });

describe("cleanRecognition", () => {
  it("gramy w granicach i całkowite, puste nazwy odpadają, pewność po angielsku", () => {
    const r = cleanRecognition({
      pozycje: [
        { nazwa: "  płatki   owsiane ", gramy: 59.6, porcja: "pół szklanki", pewnosc: "srednia" },
        { nazwa: "", gramy: 100, porcja: "", pewnosc: "wysoka" },
        { nazwa: "woda", gramy: 0, porcja: "", pewnosc: "wysoka" },
        { nazwa: "arbuz", gramy: 99999, porcja: "cały", pewnosc: "niska" },
        { nazwa: "sól", gramy: 0.2, porcja: "szczypta", pewnosc: "niska" },
      ],
      pytanie: "  Czy kawa była z cukrem? ",
      to_nie_jedzenie: false,
    });
    expect(r.items).toEqual([
      { name: "płatki owsiane", grams: 60, portion: "pół szklanki", confidence: "medium" },
      { name: "arbuz", grams: MEAL_LIMITS.maxGrams, portion: "cały", confidence: "low" },
      { name: "sól", grams: MEAL_LIMITS.minGrams, portion: "szczypta", confidence: "low" },
    ]);
    expect(r.question).toBe("Czy kawa była z cukrem?");
  });

  it("najwyżej 12 pozycji; „to nie jedzenie” zwraca pustą listę", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ nazwa: `produkt ${i}`, gramy: 10, porcja: "", pewnosc: "niska" as const }));
    expect(cleanRecognition({ pozycje: many, pytanie: null, to_nie_jedzenie: false }).items).toHaveLength(MEAL_LIMITS.items);
    expect(cleanRecognition({ pozycje: many, pytanie: null, to_nie_jedzenie: true })).toEqual({ items: [], question: null, notFood: true });
  });
});

describe("kandydaci i wybór modelu", () => {
  const recognition: Recognition = {
    items: [
      { name: "banan", grams: 120, portion: "1 sztuka", confidence: "medium" },
      { name: "masło orzechowe", grams: 15, portion: "łyżka", confidence: "low" },
      { name: "przyprawa xyz", grams: 2, portion: "", confidence: "low" },
    ],
    question: null,
    notFood: false,
  };
  const candidates = [
    mergeCandidates([own("f1", "Banan")], [off("1", "Banan suszony", 350), off("2", "Banany", 89)]),
    mergeCandidates([], [off("3", "Masło orzechowe", 600, "Sante")]),
    [],
  ];

  it("własne produkty pierwsze, bez powtórzeń, najwyżej 5", () => {
    expect(candidates[0]!.map((c) => (c.kind === "own" ? c.foodId : c.kind === "off" ? c.food.code : c.code))).toEqual(["f1", "1", "2"]);
    const dup = mergeCandidates([own("f1", "A"), own("f1", "A")], Array.from({ length: 9 }, (_, i) => off(String(i), `x${i}`, 1)));
    expect(dup).toHaveLength(MEAL_LIMITS.optionsPerItem);
    expect(dup.filter((c) => c.kind === "own")).toHaveLength(1);
  });

  it("kolejność źródeł: własne, produkty podstawowe (USDA), Open Food Facts", () => {
    const merged = mergeCandidates([own("f1", "Banan")], [{ kind: "generic", code: "banan", name: "Banan" }], [off("2", "Banany", 89)]);
    expect(merged.map((c) => c.kind)).toEqual(["own", "generic", "off"]);
    const text = matchPrompt([{ name: "banan", grams: 118, portion: "1 sztuka", confidence: "medium" }], [merged]);
    expect(text).toContain("p1-2: Banan — produkt podstawowy, 89 kcal/100 g");
    expect(candidateLabel({ kind: "generic", code: "banan", name: "Banan" })).toBe("Banan");
    const proposal = applyChoices({ items: [{ name: "banan", grams: 118, portion: "", confidence: "medium" }], question: null, notFood: false }, [merged], {
      wybory: [{ pozycja: 1, kandydat: "p1-2" }],
    });
    expect(proposal.items[0]!.pick).toEqual({ kind: "generic", code: "banan", name: "Banan" });
    expect(mealProposalSchema.safeParse(proposal).success).toBe(true);
  });

  it("lista dla modelu: identyfikatory pozycji, oznaczenie własnych produktów, kcal na 100 g", () => {
    const text = matchPrompt(recognition.items, candidates, new Map([["f1", 89]]));
    expect(text).toContain("Pozycja 1: banan (120 g)");
    expect(text).toContain(`${candidateId(0, 0)}: Banan — mój produkt, 89 kcal/100 g`);
    expect(text).toContain("p1-2: Banan suszony, 350 kcal/100 g");
    expect(text).toContain("p2-1: Masło orzechowe (Sante), 600 kcal/100 g");
    expect(text).toContain("Pozycja 3: przyprawa xyz (2 g)\n  (brak kandydatów)");
  });

  it("wybór tylko z listy danej pozycji; zmyślony albo cudzy identyfikator = brak dopasowania", () => {
    const proposal = applyChoices(recognition, candidates, {
      wybory: [
        { pozycja: 1, kandydat: "p1-3" },
        { pozycja: 1, kandydat: "p1-1" }, // drugi wybór tej samej pozycji ignorowany
        { pozycja: 2, kandydat: "p1-1" }, // identyfikator innej pozycji
        { pozycja: 3, kandydat: "p3-1" }, // pozycja bez kandydatów
        { pozycja: 7, kandydat: "p7-1" },
      ],
    });
    expect(proposal.items[0]!.pick).toEqual(off("2", "Banany", 89));
    expect(proposal.items[1]!.pick).toBeNull();
    expect(proposal.items[1]!.options).toHaveLength(1);
    expect(proposal.items[2]!.pick).toBeNull();
    expect(proposal.items[0]!.grams).toBe(120);
    expect(mealProposalSchema.safeParse(proposal).success).toBe(true);
  });

  it("bez pytania o wybór nic nie jest wybrane, opcje zostają do ręcznego wyboru", () => {
    const proposal = applyChoices(recognition, candidates, null);
    expect(proposal.items.map((i) => i.pick)).toEqual([null, null, null]);
    expect(proposal.items[0]!.options).toHaveLength(3);
  });

  it("do Open Food Facts najwyżej 6 różnych nazw", () => {
    const items = ["Banan", "banan", "ryż", "a", ...Array.from({ length: 8 }, (_, i) => `produkt ${i}`)].map((name) => ({
      name,
      grams: 10,
      portion: "",
      confidence: "low" as const,
    }));
    expect(offQueries(items)).toEqual(["banan", "ryż", "produkt 0", "produkt 1", "produkt 2", "produkt 3"]);
  });
});

describe("mealRequestSchema", () => {
  const base = { requestKey: "7f1c3c1e-5b7a-4a9e-9f0b-2f6a1d3c4b5a", description: "owsianka z bananem", images: [], ownFoods: [] };

  it("wymaga opisu albo zdjęcia", () => {
    expect(mealRequestSchema.safeParse(base).success).toBe(true);
    expect(mealRequestSchema.safeParse({ ...base, description: "  " }).success).toBe(false);
    expect(mealRequestSchema.safeParse({ ...base, description: "", images: [{ mediaType: "image/jpeg", data: "AAAA" }] }).success).toBe(true);
  });

  it("limity: opis, liczba zdjęć, własne produkty", () => {
    const image = { mediaType: "image/jpeg", data: "AAAA" };
    expect(mealRequestSchema.safeParse({ ...base, description: "x".repeat(MEAL_LIMITS.descriptionChars + 1) }).success).toBe(false);
    expect(mealRequestSchema.safeParse({ ...base, images: Array(MEAL_LIMITS.images + 1).fill(image) }).success).toBe(false);
    const foods = Array.from({ length: MEAL_LIMITS.ownFoods + 1 }, (_, i) => ({ id: `f${i}`, name: "x", brand: null }));
    expect(mealRequestSchema.safeParse({ ...base, ownFoods: foods }).success).toBe(false);
  });
});
