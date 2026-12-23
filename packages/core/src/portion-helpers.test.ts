import { describe, expect, it } from "vitest";
import { HOUSEHOLD_GRAMS } from "./meal-line";
import { portionHelpers } from "./portion-helpers";

describe("portionHelpers", () => {
  it("offers household measures from the shared table when the product has no sizes", () => {
    const kinds = portionHelpers({}).map((h) => h.kind);
    expect(kinds).toEqual(["teaspoon", "tablespoon", "handful"]);
    expect(portionHelpers({}).every((h) => h.approximate)).toBe(true);
    expect(portionHelpers({}).find((h) => h.kind === "tablespoon")?.grams).toBe(HOUSEHOLD_GRAMS.tablespoon);
  });

  it("puts the product's own piece and serving first, as exact weights", () => {
    const [piece, serving, ...rest] = portionHelpers({ pieceG: 58.4, servingG: 120 });
    expect(piece).toEqual({ kind: "piece", grams: 58, approximate: false });
    expect(serving).toEqual({ kind: "serving", grams: 120, approximate: false });
    expect(rest.map((h) => h.kind)).toEqual(["tablespoon"]);
  });

  it("does not repeat a serving that weighs the same as the piece", () => {
    expect(portionHelpers({ pieceG: 50, servingG: 50 }).filter((h) => !h.approximate)).toHaveLength(1);
  });

  it("ignores zero, negative and absurd weights", () => {
    expect(portionHelpers({ pieceG: 0, servingG: -5 }).filter((h) => !h.approximate)).toHaveLength(0);
    expect(portionHelpers({ pieceG: Number.NaN, servingG: 99999 }).filter((h) => !h.approximate)).toHaveLength(0);
  });

  it("adds a glass only for liquids", () => {
    expect(portionHelpers({}).some((h) => h.kind === "glass")).toBe(false);
    expect(portionHelpers({}, { liquid: true }).at(-1)).toEqual({ kind: "glass", grams: HOUSEHOLD_GRAMS.glass, approximate: true });
  });
});
