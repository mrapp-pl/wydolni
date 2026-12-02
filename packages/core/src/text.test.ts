import { describe, expect, it } from "vitest";
import { clipAtWord, pluralPl } from "./text";

describe("clipAtWord", () => {
  it("leaves short text unchanged and collapses whitespace", () => {
    expect(clipAtWord("  krótki   tekst ", 50)).toBe("krótki tekst");
  });
  it("clips on a word boundary and stays within the limit", () => {
    const out = clipAtWord("jeden dwa trzy cztery pięć sześć", 20);
    expect(out).toBe("jeden dwa trzy…");
    expect(out.length).toBeLessThanOrEqual(20);
  });
  it("drops trailing punctuation before the ellipsis", () => {
    expect(clipAtWord("alfa, beta, gamma", 12)).toBe("alfa, beta…");
  });
  it("hard-cuts a single long word", () => {
    const out = clipAtWord("superdługiesłowobezspacji", 10);
    expect(out.length).toBeLessThanOrEqual(10);
    expect(out.endsWith("…")).toBe(true);
  });
});

describe("pluralPl", () => {
  const f = (n: number) => pluralPl(n, "bieg", "biegi", "biegów");

  it("uses the singular only for 1", () => {
    expect(f(1)).toBe("bieg");
  });

  it("uses the few form for 2–4, 22–24 and 102", () => {
    for (const n of [2, 3, 4, 22, 23, 24, 32, 102]) expect(f(n), String(n)).toBe("biegi");
  });

  it("uses the many form for 0, 5–21, 25, 112–114 and 111", () => {
    for (const n of [0, 5, 10, 11, 12, 13, 14, 15, 21, 25, 100, 111, 112, 113, 114]) expect(f(n), String(n)).toBe("biegów");
  });

  it("treats fractions as many and negatives by absolute value", () => {
    expect(f(1.5)).toBe("biegów");
    expect(f(-1)).toBe("bieg");
    expect(f(-3)).toBe("biegi");
  });
});
