import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Today answers "what do I do today?" (#2316): session with the primary action → readiness → one plan proposal → food →
// the rest folded. The screen is a stack of conditional cards, so the order is guarded on the source: a new card must
// take a stated slot instead of landing above today's session by accident.
const source = readFileSync(join(__dirname, "DashboardScreen.tsx"), "utf8");
const body = source.slice(source.lastIndexOf("return ("));
const at = (tag: string) => {
  const i = body.indexOf(tag);
  expect(i, `${tag} is rendered on the panel home`).toBeGreaterThan(-1);
  return i;
};

describe("Today order (#2316)", () => {
  it("session, readiness, plan proposals, food, first steps, folded rest", () => {
    const order = [
      "{header}",
      "<TodayCard",
      "strengthCard",
      "{readinessCard}",
      "<BreakReturnCard",
      "<MissedCard",
      "<AdherenceCard",
      '{rowIn === "food" ? null : foodCard}',
      "{side}",
      "<FirstStepsCard",
      "<Disclosure",
      "<GoalTiles",
      "<LastWeekCard",
      "<YearPromoCard",
      "<UpdatedLine",
    ].map(at);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("nothing but the header stands above today's session", () => {
    expect(body.slice(0, at("<TodayCard")).match(/<[A-Z]\w+/g) ?? []).toEqual([]);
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
