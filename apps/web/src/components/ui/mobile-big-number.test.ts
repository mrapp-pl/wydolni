import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.tsx$/.test(name) ? [p] : [];
  });
}

describe("mobile BigNumber (UX decision 14: a number always has a unit or label)", () => {
  const big = readFileSync(join(root, "components/ui/BigNumber.tsx"), "utf8");

  it("uses tabular numbers and a muted unit", () => {
    expect(big).toMatch(/variant="numberLarge"/);
    expect(big).toMatch(/tone="muted"/);
  });

  it("Stat renders its label above the number", () => {
    const stat = readFileSync(join(root, "components/ui/Stat.tsx"), "utf8");
    expect(stat.indexOf("{label}")).toBeGreaterThan(-1);
    expect(stat.indexOf("{label}")).toBeLessThan(stat.indexOf("<BigNumber"));
  });

  it("no screen re-implements the number + unit row with numberLarge", () => {
    const offenders = files(root)
      .filter((p) => !p.endsWith("components/ui/BigNumber.tsx"))
      .filter((p) => /variant="numberLarge"[^>]*>\s*\{value\}/.test(readFileSync(p, "utf8")))
      .map((p) => p.slice(root.length));
    expect(offenders).toEqual([]);
  });
});
