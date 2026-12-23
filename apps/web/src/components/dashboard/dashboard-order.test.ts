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
      "{coachFirst ? newsCards : null}",
      "<TodayCard",
      "strengthCard",
      "{coachFirst ? null : newsCards}",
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

  it("nothing but the header stands above today's session (a coach without a plan starts with the athletes)", () => {
    expect(body.slice(0, at("<TodayCard")).match(/<[A-Z]\w+/g) ?? []).toEqual([]);
  });
});

describe("one accent button on the panel home (decision 70)", () => {
  it("plan and strength proposals leave the accent to the main action (#2316)", () => {
    const part = (file: string, from: string, to?: string) => {
      const src = readFileSync(join(__dirname, "..", file), "utf8");
      const start = src.indexOf(from);
      expect(start, `${from} in ${file}`).toBeGreaterThan(-1);
      return src.slice(start, to ? src.indexOf(to, start) : undefined);
    };
    const cards = [
      part("plan/AdaptPanel.tsx", "export function BreakReturnCard"),
      part("plan/MissedCard.tsx", "export function MissedCard"),
      part("strength/StrengthTodayCard.tsx", "function MissedStrengthCard"),
    ];
    for (const card of cards) {
      const buttons = card.match(/<Button\b[^>]*>/g) ?? [];
      expect(buttons.length).toBeGreaterThan(0);
      for (const b of buttons) expect(b).toMatch(/variant=(\{[^}]*\}|"(secondary|ghost)")/);
    }
  });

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
