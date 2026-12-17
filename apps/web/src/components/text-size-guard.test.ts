import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

// Content text on the panel is at least 14 px (`text-sm`); `text-xs` (12 px) is for captions, axis labels and badges (#1861).
// Files below still use `text-xs` and are reviewed one by one. This list only shrinks: a new file must not add `text-xs`
// for content, and a file leaves the list once it is cleaned up.
const TEXT_XS_FILES = [
  "assistant/AiWorkspace.tsx",
  "calc/CopyRowLinkButton.tsx",
  "calc/DistanceInTimePage.tsx",
  "calc/GelsCalc.tsx",
  "calc/MethodLink.tsx",
  "calc/PacePage.tsx",
  "calc/ResultPeek.tsx",
  "calc/TrackTimePage.tsx",
  "calc/results.tsx",
  "dashboard/TodayCard.tsx",
  "dashboard/WeekCard.tsx",
  "dashboard/WeekView.tsx",
  "dashboard/charts.tsx",
  "journal/MonthBars.tsx",
  "nutrition/DayTargetCard.tsx",
  "nutrition/NutritionCalendar.tsx",
  "nutrition/NutritionScreen.tsx",
  "nutrition/WaterCard.tsx",
  "nutrition/WaterStrip.tsx",
  "panel/ModeCard.tsx",
  "panel/PanelNav.tsx",
  "plan/PlanView.tsx",
  "settings/ConnectionsList.tsx",
  "site/BottomNav.tsx",
  "site/SiteSearch.tsx",
  "ui/Badge.tsx",
  "ui/Caption.tsx",
  "ui/ContentCard.tsx",
  "ui/GoalTile.tsx",
  "ui/ProgressRing.tsx",
  "ui/RangeValue.tsx",
  "ui/StepFlow.tsx",
  "ui/ToolCard.tsx",
];

const MUST_BE_CLEAN = ["dashboard/GoalTiles.tsx", "nutrition/QualityCard.tsx"];

const root = new URL(".", import.meta.url).pathname;
const withTextXs = (): string[] =>
  sources(root, { tsxOnly: true })
    .map((f) => relative(root, f))
    .filter((rel) => /\btext-xs\b/.test(readFileSync(new URL(rel, import.meta.url), "utf8")))
    .sort();

describe("content text size", () => {
  it("no new file uses text-xs (the list below is the review backlog)", () => {
    const extra = withTextXs().filter((f) => !TEXT_XS_FILES.includes(f));
    expect(extra, "use text-sm for content, or add the file to TEXT_XS_FILES with a reason in the PR").toEqual([]);
  });

  it("files cleaned up are removed from the list", () => {
    const now = new Set(withTextXs());
    expect(TEXT_XS_FILES.filter((f) => !now.has(f))).toEqual([]);
  });

  it("goal tiles and the nutrition quality card keep their content at text-sm", () => {
    for (const f of MUST_BE_CLEAN) {
      expect(readFileSync(new URL(f, import.meta.url), "utf8"), f).not.toMatch(/\btext-xs\b/);
    }
  });
});
