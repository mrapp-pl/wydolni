import { describe, expect, it } from "vitest";
import { blockLink, parseBlockHash } from "./block-link";

describe("block-link", () => {
  it("buduje link z id startu i bez", () => {
    expect(blockLink()).toBe("/app/plan#blok");
    expect(blockLink("abc")).toBe("/app/plan#blok-abc");
  });
  it("odczytuje kotwicę", () => {
    expect(parseBlockHash("#blok")).toBe("");
    expect(parseBlockHash("#blok-abc")).toBe("abc");
    expect(parseBlockHash("")).toBeNull();
    expect(parseBlockHash("#blokada")).toBeNull();
  });
});
