import { describe, expect, it } from "vitest";
import { clipAtWord } from "./text";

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
