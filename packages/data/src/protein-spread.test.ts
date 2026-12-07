import { describe, expect, it } from "vitest";
import { proteinSpreadOf } from "./protein-spread";

describe("proteinSpreadOf", () => {
  const lopsided = [
    { meal_type: "breakfast", protein_g: 10 },
    { meal_type: "dinner", protein_g: 70 },
  ];
  it("flags a finished day with most protein in one meal", () => {
    expect(proteinSpreadOf(lopsided, "2026-12-06", "2026-12-07")?.dominant).toEqual({ slot: "dinner", sharePct: 88 });
  });
  it("never judges today, a balanced day or an empty day", () => {
    expect(proteinSpreadOf(lopsided, "2026-12-07", "2026-12-07")?.dominant).toBeNull();
    expect(proteinSpreadOf([{ meal_type: "breakfast", protein_g: 40 }, { meal_type: "dinner", protein_g: 40 }], "2026-12-06", "2026-12-07")?.dominant).toBeNull();
    expect(proteinSpreadOf([{ meal_type: "lunch", protein_g: null }], "2026-12-06", "2026-12-07")).toBeNull();
  });
});
