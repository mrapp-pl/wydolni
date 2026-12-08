import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const trends = readFileSync(join(__dirname, "../../../apps/mobile/src/app/trendy.tsx"), "utf8");
// Year review on the phone (#1615): read-only, private, numbers from core, reached from Trends.
const year = readFileSync(join(__dirname, "../../../apps/mobile/src/app/rok.tsx"), "utf8");

describe("mobile year review screen", () => {
  it("takes numbers only from the core year-review functions and the shared mapper", () => {
    expect(year).toContain('from "@wydolni/core/year-review"');
    expect(year).toMatch(/yearReview\(activities, year\)/);
    expect(year).toMatch(/reviewYears\(activities\)/);
    expect(year).toMatch(/yearRecords\(rows, year\)/);
    expect(year).toContain('from "@wydolni/data/year-activity"');
  });

  it("offers only years from reviewYears, shows an empty state and has no share action", () => {
    expect(year).toMatch(/years\.map\(\(y\)/);
    expect(year).toContain("r.sessions === 0");
    expect(year).toContain('t("journal.year.empty")');
    expect(year).not.toMatch(/expo-sharing|Share\.share|shareImage|t\("journal\.year\.(share|download)/);
  });

  it("shows predicted ranges from the shared core helper only (#1794), once, with no second implementation", () => {
    expect(year).toContain("<FormPredictionsCard");
    const card = readFileSync(join(__dirname, "../../../apps/mobile/src/components/journal/FormPredictionsCard.tsx"), "utf8");
    expect(card).toContain('from "@wydolni/core/form-predictions"');
    expect(card).toMatch(/formPredictions\(activities, today\)/);
    expect(card).not.toMatch(/predictRace/);
    expect(card).toContain("predictions.length === 0");
    expect(card).toContain("t(\"journal.year.predictions.title\")");
  });

  it("is reachable from Trends and registered in the stack", () => {
    expect(trends).toContain('router.push("/rok")');
    const layout = readFileSync(join(__dirname, "../../../apps/mobile/src/app/_layout.tsx"), "utf8");
    expect(layout).toContain('name="rok"');
  });
});
