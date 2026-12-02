import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

// Guard: guide and calculator pages have exactly one <h1> and never skip a heading level (h2 -> h4),
// which keeps screen-reader heading navigation and the document outline sane.
type PageModule = { default: (props?: never) => ReactElement | Promise<ReactElement> };

const modules = import.meta.glob<PageModule>(
  ["../app/[(]public[)]/poradniki/*/page.tsx", "../app/[(]public[)]/kalkulatory/*/page.tsx"],
  { eager: true },
);

export function headingProblems(html: string): string[] {
  const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const headings = [...body.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => ({
    level: Number(m[1]),
    text: m[2]!.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 60),
  }));
  const problems: string[] = [];
  const h1s = headings.filter((h) => h.level === 1);
  if (h1s.length !== 1) problems.push(`expected exactly one h1, found ${h1s.length}: ${h1s.map((h) => `"${h.text}"`).join(", ")}`);
  let prev = 0;
  for (const h of headings) {
    if (prev && h.level > prev + 1) problems.push(`h${prev} -> h${h.level} skips a level at "${h.text}"`);
    prev = h.level;
  }
  return problems;
}

describe("headingProblems", () => {
  it("flags two h1s and skipped levels", () => {
    expect(headingProblems("<h1>A</h1><h1>B</h1>")).toHaveLength(1);
    expect(headingProblems("<h1>A</h1><h2>B</h2><h4>C</h4>")[0]).toContain("h2 -> h4");
    expect(headingProblems("<h1>A</h1><h2>B</h2><h3>C</h3><h2>D</h2>")).toEqual([]);
  });
});

describe("heading order on guides and calculators", () => {
  // Dynamic routes ([slug]) need params and are covered by their own tests.
  const entries = Object.entries(modules).filter(([path]) => !path.includes("["));

  it("finds the pages", () => {
    expect(entries.length).toBeGreaterThan(30);
  });

  it.each(entries)("%s", async (path, mod) => {
    const html = renderToStaticMarkup(await mod.default());
    expect(headingProblems(html), path).toEqual([]);
  });
});
