import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Phone Today ordered by moment (#2160, ux-kierunek §5.1, decisions 70/78/108), as the web home (#925).
const src = readFileSync(join(__dirname, "../../../apps/mobile/src/app/(tabs)/index.tsx"), "utf8");
const render = src.slice(src.indexOf("export default function TodayScreen"));
const at = (needle: string, from = 0) => {
  const i = render.indexOf(needle, from);
  expect(i, needle).toBeGreaterThan(-1);
  return i;
};
const block = (name: string) => render.slice(at(`const ${name} = (`), render.indexOf("\n  );\n", at(`const ${name} = (`)));

describe("phone Today order (#2160)", () => {
  it("plan block: change proposal, today's session, 'Nie chce mi się' right under it, then strength", () => {
    const plan = block("planBlock");
    const pos = (n: string) => plan.indexOf(n);
    expect(pos("<AdherenceCard")).toBeGreaterThan(-1);
    expect(pos("<AdherenceCard")).toBeLessThan(pos('t("plan.today.planned")'));
    expect(pos('t("plan.today.planned")')).toBeLessThan(pos("<ReluctanceCard"));
    expect(pos("<ReluctanceCard")).toBeLessThan(pos("<StrengthTodayCard"));
  });

  it("a run already in the journal is no longer a session ahead (same rule as the web, #2397)", () => {
    expect(render).toContain("const runLogged = hasOpenRunLog(");
    expect(render).toContain("const plannedRow = runLogged ? undefined :");
  });

  it("food block: yesterday's nudge, quick-log row, food card", () => {
    const food = block("foodBlock");
    expect(food.indexOf("<YesterdayNudgeCard")).toBeGreaterThan(-1);
    expect(food.indexOf("<YesterdayNudgeCard")).toBeLessThan(food.indexOf("<QuickLogRow"));
    expect(food.indexOf("<QuickLogRow")).toBeLessThan(food.indexOf("<TodayFoodCard"));
  });

  it("renders readiness first, the two blocks (food first only in the lifestyle mode), then the rest", () => {
    const body = render.slice(at("<Screen refreshControl"));
    const pos = (n: string) => {
      const i = body.indexOf(n);
      expect(i, n).toBeGreaterThan(-1);
      return i;
    };
    expect(pos("<ReadinessCard")).toBeLessThan(pos('{mode === "lifestyle" ? foodBlock : planBlock}'));
    expect(pos('{mode === "lifestyle" ? foodBlock : planBlock}')).toBeLessThan(pos('{mode === "lifestyle" ? planBlock : foodBlock}'));
    const rest = ['t("plan.today.week")', 't("plan.today.nextRace")', "<MoodCard", "<StepsWeekCard", "<LastWeekCard", "<YearPromoCard"].map(pos);
    expect(rest[0]).toBeGreaterThan(pos('{mode === "lifestyle" ? planBlock : foodBlock}'));
    expect([...rest].sort((a, b) => a - b)).toEqual(rest);
  });
});
