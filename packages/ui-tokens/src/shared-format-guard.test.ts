import { readFileSync, readdirSync } from "node:fs";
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

  it("shows the calendar day status strip from core on web and phone (#1858)", () => {
    for (const p of ["apps/web/src/components/nutrition/DayStatusStrip.tsx", "apps/mobile/src/components/calendar/DayStatusStrip.tsx"]) {
      expect(read(p), p).toContain("@wydolni/core/day-status");
    }
    expect(read("apps/mobile/src/components/calendar/CalendarScreen.tsx")).toContain("<DayStatusStrip");
  });

  it("builds the calendar day text once, in core (#1867)", () => {
    for (const p of ["apps/web/src/components/nutrition/NutritionCalendar.tsx", "apps/mobile/src/components/calendar/calendarText.ts"]) {
      const src = read(p);
      expect(src, p).toContain("@wydolni/core/calendar-text");
      expect(src, p).not.toMatch(/function (cellLabel|dayLines|raceLines|raceWeekCarbsLine)\b/);
      expect(src, p).not.toContain("nutrition.calendar.notLogged");
    }
  });

  it("has one Polish decimal formatter and no hand-rolled comma in daily-use screens (#1859)", () => {
    expect(read("packages/core/src/activity-format.ts")).not.toMatch(/export function formatDecimal\b/);
    expect(read("packages/core/src/calculators.ts").match(/export function formatDecimal\b/g)).toHaveLength(1);
    const dirs = ["apps/web/src/components/nutrition", "apps/web/src/components/dashboard", "apps/web/src/components/journal", "apps/web/src/components/plan", "apps/mobile/src/components/nutrition", "apps/mobile/src/components/plan"];
    const files = ["apps/mobile/src/app/(tabs)/cele.tsx", "apps/mobile/src/app/(tabs)/wiecej/profil.tsx", "packages/core/src/goals.ts", "packages/core/src/plan-week.ts", "packages/core/src/plan-summary.ts"];
    for (const d of dirs) for (const f of readdirSync(join(root, d), { recursive: true }) as string[]) if (/\.tsx?$/.test(f) && !/\.test\./.test(f)) files.push(`${d}/${f}`);
    for (const f of files) expect(read(f), f).not.toMatch(/\.replace\(\s*"\."\s*,\s*","\s*\)/);
  });
});
