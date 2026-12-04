import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { FEATURED_TOOLS, TOOLS, toolSummary } from "./tools";

describe("toolSummary", () => {
  it("keeps the first sentence only", () => {
    expect(toolSummary("Jedna kartka. Liczymy na Twoim urządzeniu, bez konta.")).toBe("Jedna kartka.");
    expect(toolSummary("Bez kropki")).toBe("Bez kropki");
  });

  it("no tool summary carries the on-device boilerplate", () => {
    for (const tool of TOOLS) expect(toolSummary(t(`calc.${tool.key}.lead`))).not.toMatch(/urządzeniu/);
  });

  it("featured tools exist", () => {
    for (const slug of FEATURED_TOOLS) expect(TOOLS.some((x) => x.slug === slug)).toBe(true);
  });
});
