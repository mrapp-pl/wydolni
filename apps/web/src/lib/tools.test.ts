import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { TOOLS } from "./tools";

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
});
