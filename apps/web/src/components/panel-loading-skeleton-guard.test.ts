import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Panel data screens show a layout-shaped skeleton while loading (and an error with retry), never bare text. */
const SCREENS = ["nutrition/NutritionScreen.tsx", "nutrition/NutritionCalendar.tsx", "journal/JournalScreen.tsx", "journal/YearScreen.tsx", "goals/TrendsScreen.tsx", "goals/GoalsScreen.tsx", "dashboard/DashboardScreen.tsx", "dashboard/WeekView.tsx", "plan/PlanView.tsx", "plan/ProfileView.tsx", "plan/RacesView.tsx", "race/RaceHub.tsx"];

describe("panel loading states", () => {
  it.each(SCREENS)("%s uses Loading with a skeleton and a retry", (file) => {
    const src = readFileSync(join(__dirname, file), "utf8");
    const loading = src.match(/<Loading\b[^>]*>/g) ?? [];
    expect(loading.length).toBeGreaterThan(0);
    for (const tag of loading) {
      expect(tag).toContain("skeleton=");
      expect(tag).toContain("onRetry=");
    }
  });
});
