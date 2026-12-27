import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// #2169: phone Trends folds its sections with one accessible header component; the open state is a device preference.
const root = join(__dirname, "../../../apps/mobile/src");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("phone Trends sections (#2169)", () => {
  it("section header is a 44 pt button that announces expanded/collapsed", () => {
    const src = read("components/ui/CollapsibleSection.tsx");
    expect(src).toMatch(/accessibilityRole="button"/);
    expect(src).toMatch(/accessibilityState=\{\{ expanded: open \}\}/);
    expect(src).toMatch(/minHeight: layout\.touch/);
  });

  it("every section of the shared list folds on the Trends screen, in order", () => {
    const src = read("app/trendy.tsx");
    const at = ["week", "form", "load", "weight", "sleep", "patterns", "charts"].map((s) => src.indexOf(`t("goals.trends.sections.${s}")`));
    expect(at.every((i) => i > -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(src).toContain("useOpenTrendsSections()");
    // the week notes are always open: a plain heading, not a button that does nothing
    expect(src).toMatch(/sections\.week"\)\} open locked/);
  });

  it("keeps the open state under the app prefix (cleared by 'Usuń wszystkie dane')", () => {
    expect(read("lib/trends-sections.ts")).toMatch(/const KEY = "wydolni:/);
  });
});
