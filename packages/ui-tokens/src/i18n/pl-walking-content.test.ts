import { describe, expect, it } from "vitest";
import { plCalcContent } from "./pl-calc-content";

const walking = (plCalcContent as unknown as { paceTable: { walking: Record<string, string> } }).paceTable.walking;

describe("walking pace page copy", () => {
  it("has no calorie or health claims", () => {
    const text = Object.values(walking).join(" ").toLowerCase();
    for (const banned of ["kalori", "kcal", "spalan", "odchudz", "zdrow", "leczy", "choroby"]) {
      expect(text).not.toContain(banned);
    }
  });
});
