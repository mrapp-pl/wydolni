import { describe, expect, it } from "vitest";
import { recurringAnchor, recurringItemListElements } from "./recurring-item-list";

describe("recurringItemListElements", () => {
  const runs = [
    { id: "a", name: "Run A", city: "Łódź" },
    { id: "b", name: "Run B", city: "Gdańsk" },
  ];

  it("gives every item a unique URL with its own anchor and consecutive positions", () => {
    const items = recurringItemListElements(runs, "https://www.wydolni.pl/biegi-cykliczne");
    expect(new Set(items.map((i) => i.url)).size).toBe(runs.length);
    expect(items.map((i) => i.position)).toEqual([1, 2]);
    expect(items[0]!.url).toBe(`https://www.wydolni.pl/biegi-cykliczne#${recurringAnchor("a")}`);
    expect(items[1]!.name).toBe("Run B — Gdańsk");
  });
});
