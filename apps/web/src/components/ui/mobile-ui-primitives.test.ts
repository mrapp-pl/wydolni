import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(name) ? [p] : [];
  });
}

describe("mobile UI primitives live in components/ui (one place, like the web)", () => {
  it.each(["Badge", "Segmented", "Row", "Notice", "Stat", "StepFlow", "QuickLogRow"])("%s exists in components/ui", (name) => {
    expect(existsSync(join(root, `components/ui/${name}.tsx`))).toBe(true);
  });

  it("the old components/plan/ui.tsx grab-bag is gone and nothing imports it", () => {
    expect(existsSync(join(root, "components/plan/ui.tsx"))).toBe(false);
    for (const f of files(root)) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/from "(@\/components\/plan\/ui|\.\/ui)"/);
    }
  });

  it("Badge is a pill with a word, not colour alone", () => {
    const src = readFileSync(join(root, "components/ui/Badge.tsx"), "utf8");
    expect(src).toMatch(/radius\.pill/);
    expect(src).toMatch(/\{children\}/);
  });

  it("Segmented keeps radio semantics and a touch-size target", () => {
    const src = readFileSync(join(root, "components/ui/Segmented.tsx"), "utf8");
    expect(src).toMatch(/accessibilityRole="radiogroup"/);
    expect(src).toMatch(/accessibilityRole="radio"/);
    expect(src).toMatch(/layout\.touch/);
  });

  it("StepFlow shows progress as text plus marks and exposes one heading", () => {
    const src = readFileSync(join(root, "components/ui/StepFlow.tsx"), "utf8");
    expect(src).toMatch(/accessibilityLabel=\{progressLabel\}/);
    expect(src).toMatch(/\{current\} \/ \{total\}/);
    expect(src).toMatch(/variant="heading"/);
  });

  it("QuickLogRow items are labelled buttons with touch-size height and a word beside the icon", () => {
    const src = readFileSync(join(root, "components/ui/QuickLogRow.tsx"), "utf8");
    expect(src).toMatch(/accessibilityRole="button"/);
    expect(src).toMatch(/minHeight: layout\.touch/);
    expect(src).toMatch(/\{a\.label\}/);
  });
});
