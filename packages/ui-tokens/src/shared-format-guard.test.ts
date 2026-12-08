import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
// The two copies differ only in the "same file lives in …" header line.
const body = (p: string) => read(p).replace(/^\/\/ Ten sam plik.*\n/m, "");

// Date/duration formatting must not drift between the web panel and the phone (#235).
describe("shared formatting helpers", () => {
  it("keeps the journal format helpers identical in web and mobile", () => {
    expect(body("apps/mobile/src/components/journal/format.ts")).toBe(body("apps/web/src/components/journal/format.ts"));
  });

  it("takes the nutrition week range from core, not a local copy", () => {
    for (const p of ["apps/web/src/components/nutrition/NutritionCalendar.tsx", "apps/mobile/src/components/calendar/CalendarScreen.tsx"]) {
      const src = read(p);
      expect(src, p).toContain("weekRangeLabels");
      expect(src, p).not.toMatch(/dayMonthShort/);
    }
  });

  it("builds the calendar day text once, in core (#1867)", () => {
    for (const p of ["apps/web/src/components/nutrition/NutritionCalendar.tsx", "apps/mobile/src/components/calendar/calendarText.ts"]) {
      const src = read(p);
      expect(src, p).toContain("@wydolni/core/calendar-text");
      expect(src, p).not.toMatch(/function (cellLabel|dayLines|raceLines|raceWeekCarbsLine)\b/);
      expect(src, p).not.toContain("nutrition.calendar.notLogged");
    }
  });
});
