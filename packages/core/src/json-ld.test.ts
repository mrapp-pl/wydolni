import { describe, expect, it } from "vitest";
import { safeJsonLd } from "./json-ld";

describe("safeJsonLd", () => {
  it("nie zwraca surowego <", () => {
    const out = safeJsonLd({ name: "</script><b>" });
    expect(out).not.toContain("<");
    expect(out).toContain("\\u003c/script>");
  });

  it("JSON.parse zwraca wejście", () => {
    const input = { name: "</script><b>", list: ["a<b", "\u2028x\u2029"], n: 1 };
    expect(JSON.parse(safeJsonLd(input))).toEqual(input);
  });
});
