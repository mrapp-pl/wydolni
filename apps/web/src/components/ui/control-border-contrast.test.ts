import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// WCAG 1.4.11: borders of form controls need 3:1 contrast, so they use `border-line-strong`, not `border-line`.
const FILES = [
  "components/journal/controls.tsx",
  "components/plan/WorkoutExport.tsx",
  "components/plan/PlanDayCard.tsx",
  "components/calc/PaceFinder.tsx",
];

describe("form control borders", () => {
  it.each(FILES)("%s has no low-contrast border-line on controls", (file) => {
    const source = readFileSync(join(__dirname, "../..", file), "utf8");
    const offenders = source
      .split("\n")
      .filter((line) => /\bborder-line(?![-\w])/.test(line) && /(<select|<input|<textarea|inputClass|const control|min-h-(9|10))/.test(line));
    expect(offenders).toEqual([]);
  });
});
