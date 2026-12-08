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
  it.each(["Badge", "Segmented", "Row", "Notice", "Stat", "StepFlow", "QuickLogRow", "ProgressMeter", "PortionStepper", "ElevationProfile", "PaceRhythm", "RouteLine"])("%s exists in components/ui", (name) => {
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

  it("ProgressMeter needs no SVG library and says the state in words, with a text alternative", () => {
    const src = readFileSync(join(root, "components/ui/ProgressMeter.tsx"), "utf8");
    expect(src).not.toMatch(/from "react-native-svg"/);
    expect(src).toMatch(/accessibilityRole="progressbar"/);
    expect(src).toMatch(/accessibilityLabel=\{word \? `\$\{label\}, \$\{word\}` : label\}/);
    expect(src).toMatch(/<Icon name=/);
    expect(src).toMatch(/\{word\}/);
    expect(src).toMatch(/progressOf/);
  });

  it("PortionStepper steps through core, has touch-size buttons and an adjustable value for screen readers", () => {
    const src = readFileSync(join(root, "components/ui/PortionStepper.tsx"), "utf8");
    expect(src).toMatch(/stepPortion/);
    expect(src).toMatch(/width: layout\.touch/);
    expect(src).toMatch(/minHeight: layout\.touch/);
    expect(src).toMatch(/accessibilityRole="adjustable"/);
    expect(src).toMatch(/onAccessibilityAction/);
    expect(src).not.toMatch(/from "@react-native-community\/slider"/);
  });
  it("calculator result peek: ResultHero publishes the number, the screen shows a touch-size bar and keeps it out of the a11y tree", () => {
    const peek = readFileSync(join(root, "components/calc/CalcPeek.tsx"), "utf8");
    expect(peek).toMatch(/measureInWindow/);
    expect(peek).toMatch(/KeyboardAvoidingView/);
    expect(peek).toMatch(/minHeight: layout\.touch/);
    expect(peek).toMatch(/no-hide-descendants/);
    expect(peek).toMatch(/t\("calc\.common\.peekShow"\)/);
    expect(readFileSync(join(root, "components/calc/parts.tsx"), "utf8")).toMatch(/useCalcPeekPublish/);
    expect(readFileSync(join(root, "app/(tabs)/wiecej/kalkulator/[id].tsx"), "utf8")).toMatch(/<CalcPeekFrame>/);
  });
});

describe("SyncBadge is used where a phone screen can show stale data", () => {
  it("RefreshStatus shows the sync state next to the freshness line, with Polish text from translations", () => {
    const src = readFileSync(join(root, "components/ui/RefreshStatus.tsx"), "utf8");
    expect(src).toMatch(/<SyncBadge[\s\S]*refreshFailed \? "offline" : "synced"/);
    expect(src).toMatch(/common\.syncOffline/);
    expect(src).toMatch(/<UpdatedLine/);
  });

  it.each([
    ["Jedzenie", "components/nutrition/NutritionDay.tsx"],
    ["Today", "app/(tabs)/index.tsx"],
  ])("%s uses the shared RefreshStatus instead of a bare freshness line", (_name, file) => {
    const src = readFileSync(join(root, file), "utf8");
    expect(src).toMatch(/<RefreshStatus updatedAt=\{updatedAt\} refreshFailed=\{refreshFailed\} \/>/);
    expect(src).not.toMatch(/<UpdatedLine/);
  });
});
