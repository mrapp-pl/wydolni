import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Panel home ordered by moment (#925, ux-kierunek §5.1, decisions 78/102/108): state → plan block → today → the rest.
// The screen is a stack of conditional cards, so the order is guarded on the source: a new card must take a stated
// slot instead of landing above today's session by accident.
const source = readFileSync(join(__dirname, "DashboardScreen.tsx"), "utf8");
const body = source.slice(source.indexOf("export function DashboardScreen"));
const at = (tag: string) => {
  const i = body.indexOf(`<${tag}`);
  expect(i, `${tag} is rendered on the panel home`).toBeGreaterThan(-1);
  return i;
};

describe("panel home order (#925)", () => {
  it("puts readiness, then the plan block, then today's session", () => {
    expect(at("ReadinessCard")).toBeLessThan(at("BreakReturnCard"));
    expect(at("BreakReturnCard")).toBeLessThan(at("MissedCard"));
    expect(at("MissedCard")).toBeLessThan(at("AdherenceCard"));
    expect(at("AdherenceCard")).toBeLessThan(at("FirstPlanCard"));
    expect(at("FirstPlanCard")).toBeLessThan(at("TodayCard"));
    expect(at("YesterdayNudgeCard")).toBeLessThan(at("TodayCard"));
  });

  it("keeps 'Nie chce mi się' directly under today's session (decision 108)", () => {
    expect(at("TodayCard")).toBeLessThan(at("ReluctanceCard"));
    expect(at("ReluctanceCard")).toBeLessThan(at("HabitsToday"));
  });

  it("moves goal tiles, last week and the year promo below today's blocks", () => {
    for (const below of ["GoalTiles", "LastWeekCard", "YearPromoCard"]) {
      expect(at(below), below).toBeGreaterThan(at("TodayCard"));
      expect(at(below), below).toBeGreaterThan(at("HabitsToday"));
    }
  });
});

describe("one accent button on the panel home (decision 70)", () => {
  it("last week's share actions are secondary and folded", () => {
    const card = readFileSync(join(__dirname, "LastWeekCard.tsx"), "utf8");
    const share = card.slice(card.indexOf("shareOpen"));
    expect(card.slice(card.indexOf("<details"))).toContain("shareOpen");
    // Every Button in the share block names a non-accent variant.
    const buttons = share.slice(0, share.indexOf("</details>")).match(/<Button\b[^>]*>/g) ?? [];
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(b).toMatch(/variant="(secondary|ghost)"/);
  });
});
