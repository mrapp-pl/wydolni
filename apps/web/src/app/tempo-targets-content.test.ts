import { describe, expect, it } from "vitest";
import { RACE_TARGETS, raceTargetPlan } from "@wydolni/core/race-targets";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";

const key = (slug: string, field: string) => `calc.targets.items.${slug}.${field}` as ContentKey;

describe("/tempo target texts", () => {
  it.each(RACE_TARGETS.map((r) => [r.slug, r] as const))("%s: texts exist, title fits, description states the core pace", (slug, target) => {
    for (const f of ["title", "description", "name", "lead", "faq1q", "faq1a", "faq2q", "faq2a", "faq3q", "faq3a"]) {
      expect(tc(key(slug, f), { pace: "0:00" }).length, `${slug}.${f}`).toBeGreaterThan(0);
    }
    expect(`${tc(key(slug, "title"))} · Wydolni`.length).toBeLessThanOrEqual(80);
    expect(tc(key(slug, "description")).length).toBeLessThanOrEqual(170);
    expect(tc(key(slug, "description"))).toContain(`${raceTargetPlan(target).averagePace} na km`);
  });

  it("titles are unique", () => {
    const titles = RACE_TARGETS.map((r) => tc(key(r.slug, "title")));
    expect(new Set(titles).size).toBe(titles.length);
  });
});
