import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { goalCheck } from "@wydolni/core/goal-check";
import type { LongRunInput } from "@wydolni/core/long-run-readiness";
import { seriousViolations } from "@/test/axe";
import { GoalCheckCard } from "./sections";

const TODAY = "2026-12-06";
const runs: LongRunInput[] = [
  { date: "2026-11-28", distanceKm: 10, durationS: 3000, sport: "run" },
  { date: "2026-12-01", distanceKm: 10, durationS: 3100, sport: "run" },
];
const card = (goalS: number, input: LongRunInput[] = runs) => <GoalCheckCard check={goalCheck(input, { distanceKm: 10, timeS: goalS }, TODAY)!} goalS={goalS} />;
const text = (goalS: number, input?: LongRunInput[]) => renderToStaticMarkup(card(goalS, input)).replace(/<[^>]+>/g, " ");

describe("GoalCheckCard (#1285)", () => {
  it("shows the range, the basis run and the verdict", () => {
    const h = text(3200);
    expect(h).toContain("Czy cel jest realny?");
    expect(h).toContain("Orientacyjne widełki czasu");
    expect(h).toContain("mieści się w widełkach");
  });

  it("far-off goal and empty state", () => {
    expect(text(2400)).toContain("wyraźnie poniżej widełek");
    const h = text(3000, []);
    expect(h).toContain("Za mało biegów");
    expect(h).not.toContain("widełki czasu");
  });

  it("always carries the caveat and avoids diagnosis wording", () => {
    for (const g of [2400, 2900, 3200]) {
      const h = text(g);
      expect(h).toContain("nie obietnica wyniku");
      expect(h).not.toMatch(/gotow|chor|zdrowi(?!a)/i);
    }
  });

  it("has no serious axe violations", async () => {
    expect(await seriousViolations(card(2400))).toEqual([]);
  });
});
