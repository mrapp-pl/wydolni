import { describe, expect, it } from "vitest";
import { tp } from "@wydolni/ui-tokens/i18n";

describe("race hub countdown units", () => {
  it("uses the right Polish plural form next to the big number", () => {
    expect([1, 2, 5, 22].map((n) => tp("races.hub.countdownUnit", n))).toEqual([
      "dzień do startu",
      "dni do startu",
      "dni do startu",
      "dni do startu",
    ]);
    expect(tp("races.hub.countdownAgoUnit", 1)).toBe("dzień po starcie");
    expect(tp("races.hub.countdownAgoUnit", 3)).toBe("dni po starcie");
  });
});
