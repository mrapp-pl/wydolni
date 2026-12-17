import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

// Controls sized with `min-h-8` / `min-h-9` must also carry `pointer-coarse:min-h-11` so touch targets stay >= 44 px.
// The class is applied by hand, so this source scan fails with the list of offenders when someone forgets it.

/** Class strings that use min-h-8/9 on purpose without being a tappable control. Keep each entry commented. */
const ALLOWED: ReadonlyArray<{ file: string; reason: string }> = [
  // Status line under a chart: static text, not interactive.
  { file: "components/dashboard/charts.tsx", reason: "non-interactive status text" },
];

const SMALL = /\bmin-h-[89]\b/;
const STRINGS = /"[^"\n]*"|`[^`]*`|'[^'\n]*'/g;

describe("touch targets", () => {
  it("every class string with min-h-8/min-h-9 also has pointer-coarse:min-h-11 (or is allow-listed)", () => {
    const allowed = new Set(ALLOWED.map((a) => a.file));
    const offenders: string[] = [];
    const root = new URL("..", import.meta.url).pathname;
    for (const file of sources(root, { tsxOnly: true })) {
      const rel = relative(root, file);
      if (allowed.has(rel)) continue;
      for (const m of readFileSync(file, "utf8").matchAll(STRINGS)) {
        if (SMALL.test(m[0]) && !m[0].includes("pointer-coarse:min-h-11")) offenders.push(`${rel}: ${m[0].slice(0, 90)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("allow-list entries still exist and still match (no stale exceptions)", () => {
    for (const { file } of ALLOWED) {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      expect(SMALL.test(text), `${file} no longer uses min-h-8/9: remove it from ALLOWED`).toBe(true);
    }
  });

  // Stylus and touch laptops do not report pointer-coarse, so these controls are 44 px for every pointer (#1862).
  it.each(["nutrition/QualityCard.tsx", "dashboard/GoalTiles.tsx", "nutrition/NutritionCalendar.tsx"])(
    "%s has no min-h-8/9 controls left (min-h-11 for every pointer)",
    (file) => {
      expect(readFileSync(new URL(file, import.meta.url), "utf8")).not.toMatch(SMALL);
    },
  );
});
