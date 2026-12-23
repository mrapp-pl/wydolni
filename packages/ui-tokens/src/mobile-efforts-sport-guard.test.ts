import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The phone app has no component tests, so the rule is checked in the source: a bike ride showed its fastest 5 km in min/km.
it("best efforts on the phone are counted for runs only, as on the web", () => {
  const screen = readFileSync(new URL("../../../apps/mobile/src/components/journal/ActivityDetailScreen.tsx", import.meta.url), "utf8");
  expect(screen).toMatch(/withEfforts = .*isRunLike\(data\.activity\.sport\)/);
  expect(screen).toMatch(/\{withEfforts \? \(\s*<Section title=\{t\("journal\.efforts\.title"\)\}/);
});
