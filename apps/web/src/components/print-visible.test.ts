import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The global @media print rule in globals.css hides everything except these classes. A component that calls
// window.print() without one of them would print a blank page (#130).
const VISIBLE_CLASSES = ["print-area", "pace-band", "print-sheet", "print-poster"];
// Files whose printable area lives in a child component (PrintWeek renders `.print-sheet`).
const DELEGATES = ["components/plan/PlanView.tsx"];
const ROOT = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

describe("print: components calling window.print() have a print-visible class", () => {
  const printers = sourceFiles(ROOT)
    .filter((f) => !f.endsWith("ui/PrintButton.tsx"))
    .filter((f) => !DELEGATES.includes(relative(ROOT, f)))
    .filter((f) => readFileSync(f, "utf8").includes("window.print()"));

  it("finds the tools that print", () => {
    expect(printers.length).toBeGreaterThanOrEqual(10);
  });

  it.each(printers.map((f) => relative(ROOT, f)))("%s", (file) => {
    const src = readFileSync(join(ROOT, file), "utf8");
    expect(VISIBLE_CLASSES.some((c) => new RegExp(`["'\` ]${c}[\\s"'\`]`).test(src))).toBe(true);
  });

  it("globals.css makes every listed class visible in print", () => {
    const css = readFileSync(join(ROOT, "app/globals.css"), "utf8");
    for (const c of VISIBLE_CLASSES) expect(css).toContain(`.${c} *`);
  });
});
