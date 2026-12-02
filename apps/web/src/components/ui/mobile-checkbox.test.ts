import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("mobile shared Checkbox", () => {
  const checkbox = read("components/ui/Checkbox.tsx");

  it("keeps role, state, 44 px target and lineStrong outline", () => {
    expect(checkbox).toMatch(/accessibilityRole="checkbox"/);
    expect(checkbox).toMatch(/accessibilityState=\{\{ checked, disabled: !!disabled \}\}/);
    expect(checkbox).toMatch(/minHeight: layout\.touch/);
    expect(checkbox).toMatch(/c\.lineStrong/);
  });

  it.each(["components/race/RaceHubScreen.tsx", "components/calc/TrainingPacesCalc.tsx", "app/(tabs)/cele.tsx"])(
    "%s uses Checkbox and no hand-written checkbox",
    (file) => {
      const src = read(file);
      expect(src).toContain('from "@/components/ui/Checkbox"');
      expect(src).not.toMatch(/accessibilityRole="checkbox"/);
    },
  );
});
