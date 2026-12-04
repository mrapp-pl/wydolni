// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { OUTLINE_MIN, readHeadings } from "./Outline";

const body = (html: string) => {
  const root = document.createElement("div");
  root.innerHTML = `<div id="article-body">${html}</div>`;
  return root;
};

describe("readHeadings", () => {
  it("lists every h2 of the article body exactly once, in order", () => {
    const root = body("<h2>Pierwsza</h2><p>x</p><h2 id=\"wlasny\">Druga</h2><h3>Pod</h3><h2>Trzecia</h2>");
    const items = JSON.parse(readHeadings(root)) as { id: string; label: string }[];
    expect(items.map((i) => i.label)).toEqual(["Pierwsza", "Druga", "Trzecia"]);
    expect(items[1]?.id).toBe("wlasny");
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });

  it("assigns stable ids idempotently and ignores empty headings", () => {
    const root = body("<h2>A</h2><h2> </h2><h2>B</h2>");
    const first = readHeadings(root);
    expect(readHeadings(root)).toBe(first);
    expect(JSON.parse(first)).toHaveLength(2);
  });

  it("only shows an outline from the documented minimum", () => {
    expect(OUTLINE_MIN).toBe(3);
  });
});
