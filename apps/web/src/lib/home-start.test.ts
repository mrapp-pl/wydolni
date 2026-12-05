import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { CALCULATORS } from "@/components/calc/registry";
import { HOME_START_LINKS } from "./home-start";

const publicDir = join(__dirname, "..", "app", "(public)");

describe("HOME_START_LINKS", () => {
  it("ma unikalne adresy i teksty", () => {
    expect(new Set(HOME_START_LINKS.map((l) => l.href)).size).toBe(HOME_START_LINKS.length);
    for (const l of HOME_START_LINKS) {
      expect(t(l.title).length).toBeGreaterThan(0);
      expect(t(l.lead).length).toBeGreaterThan(0);
    }
  });

  it("prowadzi nowicjusza do planu od zera do 5 km", () => {
    expect(HOME_START_LINKS.map((l) => l.href)).toContain("/plany/od-zera-do-5-km");
  });

  it("każdy adres prowadzi do istniejącej strony publicznej", () => {
    for (const { href } of HOME_START_LINKS) {
      const m = href.match(/^\/kalkulatory\/(.+)$/);
      if (m) {
        expect(CALCULATORS.some((c) => c.slug === m[1])).toBe(true);
      } else {
        expect(existsSync(join(publicDir, href, "page.tsx"))).toBe(true);
      }
    }
  });
});

describe("HOME_START_LINKS hierarchy", () => {
  it("pierwsza karta to kalkulator tempa, każda ma ikonę", () => {
    expect(HOME_START_LINKS[0]?.href).toBe("/kalkulatory/tempo-czas-dystans");
    for (const l of HOME_START_LINKS) expect(l.icon.length).toBeGreaterThan(0);
  });
});
