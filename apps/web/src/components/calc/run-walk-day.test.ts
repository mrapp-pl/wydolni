import { describe, expect, it } from "vitest";
import { RUN_WALK_LEVELS, RUN_WALK_MINUTES, buildRunWalkSession } from "@wydolni/core/run-walk";
import { t } from "@wydolni/ui-tokens/i18n";

describe("Marszobieg na dziś — teksty", () => {
  it("każdy poziom i rodzaj odcinka ma polski tekst", () => {
    for (const level of RUN_WALK_LEVELS) {
      expect(t(`calc.runWalkDay.levels.${level}`)).not.toContain("calc.");
      for (const minutes of RUN_WALK_MINUTES) {
        for (const seg of buildRunWalkSession({ level, minutes }).segments) {
          const text = t(`calc.runWalkDay.kinds.${seg.kind}`);
          expect(text).not.toContain("calc.");
          expect(text.length).toBeGreaterThan(0);
        }
      }
    }
  });
});
