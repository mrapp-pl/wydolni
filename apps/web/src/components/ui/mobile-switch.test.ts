import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(name) ? [p] : [];
  });
}

describe("mobile shared AppSwitch (WCAG 1.4.11)", () => {
  const shared = readFileSync(join(root, "components/ui/AppSwitch.tsx"), "utf8");

  it("draws the off track with lineStrong, also on iOS", () => {
    expect(shared).toMatch(/false: c\.lineStrong/);
    expect(shared).toMatch(/ios_backgroundColor=\{c\.lineStrong\}/);
  });

  it("no raw <Switch outside the shared component", () => {
    const offenders = files(root)
      .filter((p) => !p.endsWith("components/ui/AppSwitch.tsx"))
      .filter((p) => /<Switch\b/.test(readFileSync(p, "utf8")));
    expect(offenders).toEqual([]);
  });
});
