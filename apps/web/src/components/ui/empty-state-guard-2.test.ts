import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "../..");

/** Panel cards that used to end in one bare grey line now show the shared `EmptyState` (icon + one sentence). */
const KEYS: Array<[string, string]> = [
  ["components/journal/ActivityChart.tsx", "journal.detail.chartEmpty"],
  ["components/race/FuelCard.tsx", "races.fuel.empty"],
  ["components/race/FuelCard.tsx", "races.fuel.own.empty"],
  ["components/nutrition/WellnessCard.tsx", "nutrition.wellness.trendEmpty"],
];

describe("empty lines in panel cards", () => {
  it.each(KEYS)("%s shows %s through EmptyState, not a bare <p>", (file, key) => {
    const src = readFileSync(join(SRC, file), "utf8");
    expect(src).toContain(`text={t("${key}")}`);
    expect(src).not.toMatch(new RegExp(`<p[^>]*>\\{t\\("${key.replace(/\./g, "\\.")}"\\)\\}</p>`));
  });
});
