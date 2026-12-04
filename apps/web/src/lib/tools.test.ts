import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { FEATURED_TOOLS, TOOLS, TOOL_MOMENTS, toolSummary, toolsByMoment } from "./tools";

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

describe("TOOLS (no page lost from the hub)", () => {
  it("every directory under app/(public)/narzedzia is listed", () => {
    const dir = join(__dirname, "../app/(public)/narzedzia");
    const dirs = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect([...TOOLS.map((x) => x.slug)].sort()).toEqual(dirs.sort());
  });

  it("every tool has a title and a lead in the messages", () => {
    for (const tool of TOOLS) {
      for (const part of ["title", "lead"] as const) {
        const key = `calc.${tool.key}.${part}`;
        expect(t(key as never)).not.toBe(key);
      }
    }
  });

  it("every tool is in exactly one non-empty group", () => {
    const groups = toolsByMoment();
    expect(groups.map((g) => g.moment)).toEqual([...TOOL_MOMENTS]);
    for (const g of groups) expect(g.tools.length).toBeGreaterThan(0);
    expect(groups.flatMap((g) => g.tools.map((x) => x.slug)).sort()).toEqual(TOOLS.map((x) => x.slug).sort());
  });
});
