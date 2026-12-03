import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { TOOLS, TOOL_MOMENTS, toolsByMoment } from "./tools";

describe("TOOLS (linki z huba /kalkulatory)", () => {
  it("każdy katalog w app/(public)/narzedzia jest na liście", () => {
    const dir = join(__dirname, "../app/(public)/narzedzia");
    const dirs = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect([...TOOLS.map((x) => x.slug)].sort()).toEqual(dirs.sort());
  });

  it("każde narzędzie ma tytuł i opis w tłumaczeniach", () => {
    for (const tool of TOOLS) {
      for (const part of ["title", "lead"] as const) {
        const key = `calc.${tool.key}.${part}`;
        expect(t(key as never)).not.toBe(key);
      }
    }
  });

  it("każde narzędzie trafia dokładnie do jednej niepustej grupy", () => {
    const groups = toolsByMoment();
    expect(groups.map((g) => g.moment)).toEqual([...TOOL_MOMENTS]);
    for (const g of groups) expect(g.tools.length).toBeGreaterThan(0);
    expect(groups.flatMap((g) => g.tools.map((x) => x.slug)).sort()).toEqual(TOOLS.map((x) => x.slug).sort());
  });
});
