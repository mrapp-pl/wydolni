import { describe, expect, it } from "vitest";
import { nextProgramTitle, PROGRAM_TITLE_MAX } from "./strength-program-title";

describe("nextProgramTitle", () => {
  it("trims and collapses whitespace", () => {
    expect(nextProgramTitle("  Siła   zimą ", "Stary")).toBe("Siła zimą");
  });
  it("returns null for empty or unchanged input", () => {
    expect(nextProgramTitle("   ", "Stary")).toBeNull();
    expect(nextProgramTitle("Stary ", "Stary")).toBeNull();
  });
  it("caps the length", () => {
    expect(nextProgramTitle("a".repeat(200), "x")).toHaveLength(PROGRAM_TITLE_MAX);
  });
});
