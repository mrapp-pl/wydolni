import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// #2170: web and phone Trends filter running-only and eating-only content with the same core mapping
// (`@wydolni/core/trends-modules`), so the two screens cannot drift apart.
const read = (rel: string) => readFileSync(join(__dirname, "../../..", rel), "utf8");

describe.each([
  ["web", "apps/web/src/components/goals/TrendsScreen.tsx"],
  ["phone", "apps/mobile/src/app/trendy.tsx"],
])("%s Trends", (_name, file) => {
  it("filters notes, deltas and cards by the saved modules through core", () => {
    const src = read(file);
    expect(src).toContain('from "@wydolni/core/trends-modules"');
    expect(src).toContain("observationAllowed(rule, modules)");
    expect(src).toMatch(/patternsForModules\(patternsCard\(/);
    expect(src).toMatch(/deltasForModules\(trendsWeekDeltas\(/);
    expect(src).toMatch(/deltasForModules\(monthDeltas\(/);
    for (const card of ["runnerForm", "volumeVsUsual", "monthRecords", "weekLoadIntake", "intakeWeight", "energyExpenditure", "kcalChart"]) {
      expect(src, card).toContain(`show("${card}")`);
    }
  });

  it("takes the note text from observationTextKey: the plain rule key would drop the wording for left-out races (#2186)", () => {
    const src = read(file);
    expect(src).toContain("nutrition.weekSummary.obs.${observationTextKey(o)}");
    expect(src).not.toContain("nutrition.weekSummary.obs.${o.rule}");
  });
});
