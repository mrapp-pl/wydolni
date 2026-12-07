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

  it("is reachable from Trends and registered in the stack", () => {
    expect(trends).toContain('router.push("/rok")');
    const layout = readFileSync(join(__dirname, "../../../apps/mobile/src/app/_layout.tsx"), "utf8");
    expect(layout).toContain('name="rok"');
  });
});
