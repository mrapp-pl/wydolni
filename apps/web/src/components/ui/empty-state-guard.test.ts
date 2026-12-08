import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Panel empty blocks use the shared EmptyState (icon + centred sentence), not a bare muted paragraph.
const FILES = [
  "goals/TrendsScreen.tsx",
  "goals/TrendChart.tsx",
  "nutrition/FoodsCard.tsx",
  "race/sections.tsx",
  "plan/AdaptPanel.tsx",
  "plan/AvailablePanel.tsx",
];
const BARE_EMPTY = /<p className="text-(?:sm|md) text-muted">\{t\("[\w.]*(?:empty|none|nothing|noData)"\)\}<\/p>/;

describe("empty-state guard", () => {
  it.each(FILES)("%s has no bare muted empty paragraph", (file) => {
    const src = readFileSync(join(__dirname, "..", file), "utf8");
    expect(src).not.toMatch(BARE_EMPTY);
    expect(src).toContain("<EmptyState");
  });
});
