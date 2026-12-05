import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ABOVE_BOTTOM_NAV } from "./layout";

const read = (rel: string) => readFileSync(join(__dirname, "..", rel), "utf8");

// Tailwind `min-h-N` = N / 4 rem. Pinned bars sit above the nav, so the constant must equal the nav tab height.
function offsetRem(): number {
  const match = /calc\((\d+(?:\.\d+)?)rem\+/.exec(ABOVE_BOTTOM_NAV);
  if (!match?.[1]) throw new Error("ABOVE_BOTTOM_NAV has no rem offset");
  return Number(match[1]);
}

function tabHeightRem(source: string): number {
  // Tab links are the tallest `flex min-h-N` element in a nav file (other rows are shorter).
  const heights = [...source.matchAll(/flex min-h-(\d+) /g)].map((m) => Number(m[1]));
  if (heights.length === 0) throw new Error("no min-h-N tab class found");
  return Math.max(...heights) / 4;
}

describe("bottom navigation offset", () => {
  it("equals the tab height of both the public BottomNav and the PanelNav", () => {
    expect(tabHeightRem(read("site/BottomNav.tsx"))).toBe(offsetRem());
    expect(tabHeightRem(read("panel/PanelNav.tsx"))).toBe(offsetRem());
  });

  it("is used by the pinned bars instead of a second literal", () => {
    for (const file of ["calc/ResultPeek.tsx", "site/BottomNav.tsx", "ui/StickyAction.tsx"]) {
      const source = read(file);
      expect(source).toContain("ABOVE_BOTTOM_NAV");
      expect(source).not.toContain("bottom-[calc(3.5rem");
    }
  });

  it("keeps the cookie banner above every pinned bar (z-30 over z-10) on the same offset", () => {
    const z = (file: string) => Number(/ z-(\d+) /.exec(read(file))?.[1]);
    const banner = read("legal/CookieBanner.tsx");
    expect(banner).toContain("ABOVE_BOTTOM_NAV");
    for (const file of ["calc/ResultPeek.tsx", "ui/StickyAction.tsx"]) {
      expect(z("legal/CookieBanner.tsx")).toBeGreaterThan(z(file));
    }
    expect(banner).not.toContain("bottom-[calc(3.5rem");
  });
});
