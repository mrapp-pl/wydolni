import { describe, expect, it } from "vitest";
import { DEFAULT_USD_PLN, usdPlnRate } from "./gate";

describe("usdPlnRate", () => {
  it("bierze kurs z AI_USD_PLN_RATE", () => {
    expect(usdPlnRate({ AI_USD_PLN_RATE: "3.95" })).toBe(3.95);
    expect(usdPlnRate({ AI_USD_PLN_RATE: " 4.2 " })).toBe(4.2);
  });

  it("przy braku lub błędnej wartości wraca do kursu domyślnego", () => {
    for (const raw of [undefined, "", "  ", "abc", "0", "-1", "NaN", "Infinity"]) {
      expect(usdPlnRate({ AI_USD_PLN_RATE: raw })).toBe(DEFAULT_USD_PLN);
    }
    expect(usdPlnRate({})).toBe(DEFAULT_USD_PLN);
  });
});
