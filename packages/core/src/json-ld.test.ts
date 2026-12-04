import { describe, expect, it } from "vitest";
import { ITEM_LIST_MAX, itemListJsonLd, safeJsonLd } from "./json-ld";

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

describe("itemListJsonLd", () => {
  it("returns null for empty input", () => {
    expect(itemListJsonLd([])).toBeNull();
  });

  it("numbers items from 1 and keeps the absolute URLs", () => {
    expect(itemListJsonLd([{ name: "A", url: "https://x.pl/a" }, { name: "B", url: "https://x.pl/b" }])).toEqual({
      "@type": "ItemList",
      numberOfItems: 2,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "A", url: "https://x.pl/a" },
        { "@type": "ListItem", position: 2, name: "B", url: "https://x.pl/b" },
      ],
    });
  });

  it("caps the list at ITEM_LIST_MAX", () => {
    const many = Array.from({ length: ITEM_LIST_MAX + 25 }, (_, i) => ({ name: `n${i}`, url: `https://x.pl/${i}` }));
    const list = itemListJsonLd(many) as { numberOfItems: number; itemListElement: { position: number }[] };
    expect(list.numberOfItems).toBe(ITEM_LIST_MAX);
    expect(list.itemListElement).toHaveLength(ITEM_LIST_MAX);
    expect(list.itemListElement.at(-1)?.position).toBe(ITEM_LIST_MAX);
  });

  it("honours a larger explicit max", () => {
    const many = Array.from({ length: 144 }, (_, i) => ({ name: `n${i}`, url: `https://x.pl/${i}` }));
    expect((itemListJsonLd(many, many.length) as { numberOfItems: number }).numberOfItems).toBe(144);
  });
});
