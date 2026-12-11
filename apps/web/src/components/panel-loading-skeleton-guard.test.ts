import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Panel data screens show a layout-shaped skeleton while loading (and an error with retry), never bare text. */
const SCREENS = [
  "nutrition/NutritionScreen.tsx",
  "nutrition/NutritionCalendar.tsx",
  "journal/JournalScreen.tsx",
  "journal/YearScreen.tsx",
  "goals/TrendsScreen.tsx",
  "goals/GoalsScreen.tsx",
  "dashboard/DashboardScreen.tsx",
  "dashboard/WeekView.tsx",
  "plan/PlanView.tsx",
  "plan/ProfileView.tsx",
  "plan/RacesView.tsx",
  "race/RaceHub.tsx",
];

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

/** Detail routes have their own `loading.tsx` with the shared PanelSkeleton, so no blank area flashes before the client component mounts. */
const DETAIL_ROUTES = [
  "dziennik/[id]",
  "starty/[id]",
  "trener/[id]",
  "kalkulatory/[slug]",
];

describe("panel detail route loading shells", () => {
  it.each(DETAIL_ROUTES)(
    "app/app/%s/loading.tsx renders PanelSkeleton",
    (route) => {
      const src = readFileSync(
        join(__dirname, "../app/app", route, "loading.tsx"),
        "utf8",
      );
      expect(src).toContain("<PanelSkeleton");
      expect(src).toContain("export default function Loading");
    },
  );
});
