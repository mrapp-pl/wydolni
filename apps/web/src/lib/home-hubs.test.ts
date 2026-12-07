import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { CALCULATORS } from "@/components/calc/registry";
import { HOME_HUBS, HOME_PICKS } from "./home-hubs";

const publicDir = join(__dirname, "..", "app", "(public)");

describe("home hubs and picks", () => {
  it("lists the five hubs in main-menu order", () => {
    expect(HOME_HUBS.map((h) => h.href)).toEqual(["/poradniki", "/kalkulatory", "/plany", "/narzedzia", "/starty"]);
  });

  it("has unique addresses and non-empty texts", () => {
    const all = [...HOME_HUBS, ...HOME_PICKS];
    expect(new Set(all.map((c) => c.href)).size).toBe(all.length);
    for (const c of all) {
      expect(t(c.title).length).toBeGreaterThan(0);
      expect(t(c.lead).length).toBeGreaterThan(0);
    }
  });

  it("gives each pick the same icon as its hub, never a title initial", () => {
    expect(HOME_PICKS.map((p) => p.icon)).toEqual(["blog", "calculators"]);
    for (const p of HOME_PICKS) expect(HOME_HUBS.some((h) => h.icon === p.icon)).toBe(true);
  });

  it("every address points to an existing public page", () => {
    for (const { href } of [...HOME_HUBS, ...HOME_PICKS]) {
      const calc = href.match(/^\/kalkulatory\/(.+)$/);
      if (calc) expect(CALCULATORS.some((c) => c.slug === calc[1])).toBe(true);
      else expect(existsSync(join(publicDir, href, "page.tsx"))).toBe(true);
    }
  });
});
