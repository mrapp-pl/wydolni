import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard for the system "larger text" setting: a touch target or a text row must grow with the font,
// so it uses `minHeight`, never a fixed `height`, for `layout.touch` and for fixed-height caption rows.
const ROOT = join(__dirname, "../../../apps/mobile/src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

describe("phone app at large font scale", () => {
  it("never pins a touch target to a fixed height", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(ROOT)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/(^|[^a-zA-Z])height:\s*(label \? \d+ : )?layout\.touch/.test(line)) offenders.push(`${file.slice(ROOT.length + 1)}:${i + 1}`);
        });
    }
    expect(offenders).toEqual([]);
  });

  it("does not clip text in a fixed-height AppText row", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(ROOT)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/<AppText\b[^>]*style=\{\{\s*height:/.test(line)) offenders.push(`${file.slice(ROOT.length + 1)}:${i + 1}`);
        });
    }
    expect(offenders).toEqual([]);
  });

  it("never truncates a number: a one-line number shrinks to fit instead", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(ROOT)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/<AppText\b[^>]*variant="number"[^>]*numberOfLines=\{1\}/.test(line) && !line.includes("adjustsFontSizeToFit")) offenders.push(`${file.slice(ROOT.length + 1)}:${i + 1}`);
        });
    }
    expect(offenders).toEqual([]);
  });
  it("gives every shared Button a 44 px minimum width as well as height (arrow buttons were 38 px wide)", () => {
    const button = readFileSync(join(ROOT, "components/ui/Button.tsx"), "utf8");
    expect(button).toMatch(/minHeight: layout\.touch/);
    expect(button).toMatch(/minWidth: layout\.touch/);
  });

  it("shrinks bottom-tab labels to fit instead of cutting them to 'Kalend…' at 320 px (#1746)", () => {
    const tabs = readFileSync(join(ROOT, "app/(tabs)/_layout.tsx"), "utf8");
    const label = tabs.slice(tabs.indexOf("function TabLabel"), tabs.indexOf("function MeasuredTabBar"));
    expect(label).toMatch(/numberOfLines=\{1\}/);
    expect(label).toMatch(/adjustsFontSizeToFit/);
    expect(label).toMatch(/minimumFontScale=/);
  });

  it("keeps shared label/value rows able to wrap or shrink", () => {
    const read = (f: string) => readFileSync(join(ROOT, "components/ui", f), "utf8");
    expect(read("MacroBars.tsx")).toMatch(/flexWrap: "wrap", justifyContent: "space-between"/);
    expect(read("ProgressMeter.tsx")).toMatch(/tone="muted" style=\{\{ flexShrink: 1 \}\}/);
    expect(read("PortionStepper.tsx")).toMatch(/numberOfLines=\{1\} adjustsFontSizeToFit/);
  });

  it("lets food names in search results and My foods wrap to two lines instead of cutting the brand", () => {
    for (const f of ["nutrition/SearchStep.tsx", "nutrition/MyFoods.tsx"]) {
      const src = readFileSync(join(ROOT, "components", f), "utf8");
      expect(src, f).not.toMatch(/<AppText numberOfLines=\{1\}>\{(label\(food\)|isDishFood|f\.brand)/);
      expect(src, f).toMatch(/<AppText numberOfLines=\{2\}>/);
    }
  });
});
