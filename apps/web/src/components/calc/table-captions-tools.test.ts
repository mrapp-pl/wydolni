import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A table wrapped in a labelled ScrollRegion still needs its own accessible name (<caption>), otherwise
// screen readers announce an unnamed table.
const FILES = [
  "components/calc/CouchChallengeTool.tsx",
  "components/calc/GroupSessionTool.tsx",
  "components/calc/OutlineTool.tsx",
  "components/calc/StartCardTool.tsx",
];

const PANEL_FILES = [
  "components/race/sections.tsx",
  "components/race/FuelCard.tsx",
  "components/plan/RacesView.tsx",
];

describe("table captions (race and plan screens)", () => {
  it.each(PANEL_FILES)("%s: every <table> is followed by a <caption>", (file) => {
    const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    const tables = src.match(/<table\b/g)?.length ?? 0;
    const captioned = src.match(/<table\b[^>]*>\s*<caption\b/g)?.length ?? 0;
    expect(tables).toBeGreaterThan(0);
    expect(captioned).toBe(tables);
  });
});

describe("table captions (tools)", () => {
  it.each(FILES)("%s: every <table> is followed by a <caption>", (file) => {
    const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    const tables = src.match(/<table\b/g)?.length ?? 0;
    const captioned = src.match(/<table\b[^>]*>\s*<caption\b/g)?.length ?? 0;
    expect(tables).toBeGreaterThan(0);
    expect(captioned).toBe(tables);
  });
});
