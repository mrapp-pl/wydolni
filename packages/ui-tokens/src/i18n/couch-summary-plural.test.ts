import { describe, expect, it } from "vitest";
import { tp } from "./index";

describe("couch challenge summary plural", () => {
  const args = { from: "1 gru", to: "28 gru" };
  it("keeps the current text for 4 weeks", () => {
    expect(tp("calc.couchChallenge.summary", 4, args)).toBe("4 tygodnie planu: od 1 gru do 28 gru.");
  });
  it("uses the right form for 1, 5 and 22", () => {
    expect(tp("calc.couchChallenge.summary", 1, args)).toContain("1 tydzień planu");
    expect(tp("calc.couchChallenge.summary", 5, args)).toContain("5 tygodni planu");
    expect(tp("calc.couchChallenge.summary", 22, args)).toContain("22 tygodnie planu");
  });
});
