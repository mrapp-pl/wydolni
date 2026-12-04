import { describe, expect, it } from "vitest";
import { PLAN_PAGES } from "@wydolni/core/plan-page";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

const FIELDS = ["title", "description", "h1", "lead", "forWhoText", "weeksText", "faq1q", "faq1a"] as const;
const text = (slug: string, f: string) => t(`plany.${slug}.${f}` as MessageKey);

describe("/plany pages: texts", () => {
  it("every plan page has a unique title, description and h1", () => {
    for (const f of ["title", "description", "h1"] as const) {
      const all = PLAN_PAGES.map((p) => text(p.slug, f));
      expect(new Set(all).size, f).toBe(all.length);
    }
  });

  it("every plan page has the full text set, with the week count in the title or text of week-variants", () => {
    for (const p of PLAN_PAGES) {
      for (const f of FIELDS) expect(text(p.slug, f).length, `${p.slug}.${f}`).toBeGreaterThan(10);
      if (/-\d+-tygodni$/.test(p.slug)) expect(text(p.slug, "title")).toContain(String(p.weeks));
    }
  });
});
