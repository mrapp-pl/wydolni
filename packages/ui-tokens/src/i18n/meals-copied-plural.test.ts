import { describe, expect, it } from "vitest";
import { tp } from "./index";

describe("copied meals plural", () => {
  const forms = [
    [1, "wpis"],
    [2, "wpisy"],
    [5, "wpisów"],
    [12, "wpisów"],
    [22, "wpisy"],
  ] as const;
  it.each(forms)("copied: %i -> %s", (n, word) => {
    expect(tp("nutrition.meals.copied", n)).toBe(`Skopiowano ${n} ${word}.`);
  });
  it.each(forms)("copiedTo: %i -> %s", (n, word) => {
    expect(tp("nutrition.meals.copiedTo", n, { day: "2026-11-02" })).toBe(`Skopiowano ${n} ${word} na 2026-11-02.`);
  });
});
