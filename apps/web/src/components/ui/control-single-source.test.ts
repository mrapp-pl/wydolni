import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Form controls take radius, border, 40/44 px height and focus from `controlClass`; no page-local copies.
const ROOT = join(__dirname, "../..");
// text-sm controls that have not moved yet (they would grow from 14 to 16 px); shrink this list, never grow it.
const ALLOWED = new Set(["components/plan/WorkoutExport.tsx", "components/plan/PlanDayCard.tsx", "components/admin/DraftForms.tsx"]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return files(full);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

describe("control surface", () => {
  it("is defined only in components/ui/control.ts", () => {
    const offenders = files(ROOT)
      .map((f) => relative(ROOT, f))
      .filter((f) => !f.startsWith("components/ui/") && !ALLOWED.has(f))
      .filter((f) => readFileSync(join(ROOT, f), "utf8").includes("focus-visible:border-accent focus-visible:outline-offset-0"));
    expect(offenders).toEqual([]);
  });
});
