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

  it.each(RACE_TARGETS.map((r) => [r.slug] as const))("%s: faq1a quotes pace, speed and split times only via placeholders", (slug) => {
    const raw = tc(key(slug, "faq1a"), { pace: "{pace}", speed: "{speed}", t2: "{t2}", t4: "{t4}", t5: "{t5}", t8: "{t8}", tHalf: "{tHalf}" });
    expect(raw.replace(/\{\w+\}/g, "")).not.toMatch(/\d+:\d{2}|\d+,\d km\/h/);
  });

  it("titles are unique", () => {
    const titles = RACE_TARGETS.map((r) => tc(key(r.slug, "title")));
    expect(new Set(titles).size).toBe(titles.length);
  });
});
