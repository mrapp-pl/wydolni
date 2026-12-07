import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { t } from "./index";
import { tCalc } from "./calc-lite";
import type { MessageKey } from "./index";

const KEYS: MessageKey[] = [
  "calc.common.unit",
  "calc.common.errors.time",
  "calc.distances.mile",
  "calc.hub.exampleLabel",
  "calc.hub.featured.pace.example",
  "calc.calculators.pace.solveFor",
  "calc.calculators.predict.empty",
  "embed.paceTitle",
  "embed.footer",
  "common.required",
  "common.optional",
  "auth.fields.passwordReveal",
  "auth.fields.passwordHide",
  "calc.paceBand.title",
  "calc.paceBand.scenarios.badDay",
  "calc.paceBand.steps.5",
  "site.printFooter",
];

describe("tCalc (lekki tłumacz kalkulatorów, #970)", () => {
  it.each(KEYS)("%s zwraca ten sam tekst co globalne t()", (key) => {
    expect(tCalc(key)).toBe(t(key));
    expect(tCalc(key)).not.toBe(key);
  });

  it("nie importuje pełnego słownika (inaczej wraca ~100 KB gzip do paczki klienta)", () => {
    for (const file of ["calc-lite.ts", "pl-calc-shared.ts"]) {
      const src = readFileSync(new URL(file, import.meta.url), "utf8");
      // import type jest wymazywany przy kompilacji, więc dozwolony; zwykły import słownika nie.
      expect(src).not.toMatch(/^import (?!type)[^;]*from "\.\/(pl|index)";/m);
    }
  });
});
