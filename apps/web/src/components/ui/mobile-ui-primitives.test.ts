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
  it.each(["Badge", "Segmented", "Row", "Notice", "Stat"])("%s exists in components/ui", (name) => {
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
});
