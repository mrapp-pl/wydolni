import { describe, expect, it } from "vitest";
import { tc } from "./content";
import { t } from "./index";

// One Polish term ("taper") in calculators, guide and hubs; "tapering" stays only as a glossary alias.
describe("taper terminology", () => {
  const keys = [
    "guides.tapering.name",
    "guides.tapering.title",
    "guides.tapering.lead",
    "guides.tapering.whatTitle",
    "guides.tapering.lengthTitle",
    "guides.tapering.toolsTitle",
    "guides.tapering.toolTaper",
  ] as const;
  it("guide headings use 'taper', not 'tapering'", () => {
    for (const k of keys) expect(tc(k).toLowerCase(), k).not.toContain("tapering");
  });
  it("hub and recovery links use 'taper'", () => {
    expect(t("plany.hub.guideTaper")).toMatch(/^Taper /);
    expect(t("recovery.toolGuideTaper")).toBe("Poradnik: taper przed startem");
  });
  it("the guide lead glosses the term on first mention", () => {
    expect(tc("guides.tapering.lead")).toMatch(/^Taper to świadome zmniejszenie objętości treningu/);
  });
});
