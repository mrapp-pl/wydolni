import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard (#1588): the phone Trends screen shows the same month-vs-last-month card as the web, from the same core helper.
const trends = readFileSync(join(__dirname, "../../../apps/mobile/src/app/trendy.tsx"), "utf8");

describe("mobile Trends month review card", () => {
  it("uses the shared core helper on consent-scoped days, not copied logic", () => {
    expect(trends).toContain('from "@wydolni/core/month-deltas"');
    expect(trends).toMatch(/monthDeltas\(\{ days, runs: runDays, today \}\)/);
    expect(trends).toContain("const days = consentScopedDays(");
  });

  it("renders the card only when a metric passed the data guards, with the shared copy keys", () => {
    // #2194: with the strength module on, a strength line alone may also show the card.
    expect(trends).toMatch(/months\.length > 0( \|\| data\.monthLift)?( \|\| best)? \? \(/);
    expect(trends).toContain('t("goals.trends.month.title")');
    expect(trends).toContain("monthDeltaParams(d, fmt)");
    expect(trends).toContain('t("goals.trends.month.note")');
  });

  it("the strength line comes from the core helper and only with the module on (#2194)", () => {
    expect(trends).toContain("monthStrength({");
    expect(trends).toMatch(/strengthOn \? strengthLoadIn\(/);
    expect(trends).toContain('t("goals.trends.month.strength"');
  });
});
