import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A table wrapped in a labelled ScrollRegion still needs its own accessible name (<caption>), otherwise
// screen readers announce an unnamed table.
const FILES = [
  "app/(public)/plany/[slug]/page.tsx",
  "components/calc/PaceBandTable.tsx",
  "components/calc/IntervalTimesTable.tsx",
  "components/calc/RunWalkTable.tsx",
];

describe("table captions (public pages and shared tables)", () => {
  it.each(FILES)("%s: every <table> is followed by a <caption>", (file) => {
    const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    const tables = src.match(/<table\b/g)?.length ?? 0;
    const captioned = src.match(/<table\b[^>]*>\s*<caption\b/g)?.length ?? 0;
    expect(tables).toBeGreaterThan(0);
    expect(captioned).toBe(tables);
  });
});
