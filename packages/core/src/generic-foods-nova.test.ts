import { describe, expect, it } from "vitest";
import { GENERIC_FOODS } from "./generic-foods";
import { genericNova, genericNovaByName } from "./generic-foods-nova";

describe("NOVA produktów podstawowych", () => {
  it("każdy produkt ma grupę 1–4; owoce 1, pieczywo 3, parówki 4", () => {
    for (const g of GENERIC_FOODS) expect([1, 2, 3, 4]).toContain(genericNova(g.code));
    expect(genericNova("banan")).toBe(1);
    expect(genericNova("chleb-zytni")).toBe(3);
    expect(genericNova("parowki")).toBe(4);
    expect(genericNova("miod")).toBe(2);
    expect(genericNova("nie-ma")).toBeNull();
  });

  it("po nazwie (produkty zapisane przed NOVA), bez względu na wielkość liter", () => {
    expect(genericNovaByName(" banan ")).toBe(1);
    expect(genericNovaByName("Banan suszony z cukrem")).toBeNull();
  });
});
