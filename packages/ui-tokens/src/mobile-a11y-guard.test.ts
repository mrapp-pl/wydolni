import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard for apps/mobile: radios expose `checked`, radiogroups have an accessible name,
// and Field puts its error into the accessible name (hints can be disabled on iOS).
const ROOT = join(__dirname, "../../../apps/mobile/src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx$/.test(name) ? [path] : [];
  });
}

const sources = files(ROOT).map((path) => ({ path, text: readFileSync(path, "utf8") }));

describe("mobile accessibility guards", () => {
  it("every radio Pressable uses accessibilityState.checked", () => {
    const bad = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/accessibilityRole="radio"[^>]*?accessibilityState=\{\{([^}]*)\}\}/gs)]
        .filter((m) => !/\bchecked\b/.test(m[1] ?? ""))
        .map(() => path),
    );
    expect(bad).toEqual([]);
  });

  it("every radiogroup has an accessibilityLabel", () => {
    const bad = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/<View\b[^>]*accessibilityRole="radiogroup"[^>]*>/gs)]
        .filter((m) => !/accessibilityLabel=/.test(m[0]))
        .map(() => path),
    );
    expect(bad).toEqual([]);
  });

  it("a View with accessibilityLabel is accessible or has a role (no bare labelled View)", () => {
    const bad = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/<View\b[^>]*>/gs)]
        .filter((m) => /accessibilityLabel=/.test(m[0]) && !/\baccessible\b|accessibilityRole=|accessibilityViewIsModal/.test(m[0]))
        .map(() => path),
    );
    expect(bad).toEqual([]);
  });

  it("Screen dismisses the keyboard on scroll and lets callers override it", () => {
    const screen = readFileSync(join(ROOT, "components/ui/Screen.tsx"), "utf8");
    const dismiss = screen.indexOf("keyboardDismissMode=");
    expect(dismiss).toBeGreaterThan(-1);
    // phones only: on the web build RN-web would blur the focused field on every scroll (#2244)
    expect(screen).toContain('Platform.OS === "ios" ? "interactive" : Platform.OS === "android" ? "on-drag" : "none"');
    // `{...props}` comes after the default, so a prop on <Screen> wins.
    expect(screen.indexOf("{...props}")).toBeGreaterThan(dismiss);
  });

  it("Field includes the error in the accessible name", () => {
    const field = readFileSync(join(ROOT, "components/ui/Field.tsx"), "utf8");
    expect(field).toContain("accessibilityLabel={error ? `${markedLabel}, ${error}` : markedLabel}");
  });

  it("Field renders the required/optional marker in label and accessible name", () => {
    const field = readFileSync(join(ROOT, "components/ui/Field.tsx"), "utf8");
    expect(field).toContain('t(marker === "required" ? "common.required" : "common.optional")');
    expect(field).toContain("<AppText variant=\"caption\">{markedLabel}</AppText>");
  });

  it("fields that are validated as required pass marker=\"required\"", () => {
    const expected: [string, string][] = [
      ["components/shoes/ShoesList.tsx", 'label={t("shoes.add.brand")} marker="required"'],
      ["components/shoes/ShoesList.tsx", 'label={t("shoes.add.model")} marker="required"'],
      ["app/(tabs)/starty.tsx", 'label={t("races.form.name")} marker="required"'],
      ["components/nutrition/MealsSection.tsx", 'label={t("nutrition.add.name")} marker="required"'],
    ];
    for (const [file, snippet] of expected) {
      expect(readFileSync(join(ROOT, file), "utf8"), `${file}: ${snippet}`).toContain(snippet);
    }
  });

  it("switches are rows: label inside the Pressable, role switch, no bare AppSwitch next to a text", () => {
    const row = readFileSync(join(ROOT, "components/ui/SwitchRow.tsx"), "utf8");
    expect(row).toContain('accessibilityRole="switch"');
    expect(row).toContain("layout.touch");
    const bare = sources
      .filter(({ path }) => !/components\/ui\/(SwitchRow|AppSwitch)\.tsx$/.test(path))
      .filter(({ text }) => /<AppSwitch\b/.test(text))
      .map(({ path }) => path);
    expect(bare).toEqual([]);
  });

  it("BottomSheet keeps inputs above the keyboard and can name the dialog", () => {
    const sheet = readFileSync(join(ROOT, "components/ui/BottomSheet.tsx"), "utf8");
    expect(sheet).toContain("automaticallyAdjustKeyboardInsets");
    expect(sheet).toContain("keyboardDismissMode=");
    expect(sheet).toMatch(/title\?: string/);
    expect(sheet).toContain("accessibilityLabel={title}");
    const calendar = readFileSync(join(ROOT, "components/calendar/CalendarScreen.tsx"), "utf8");
    expect(calendar).toMatch(/<BottomSheet[\s\S]{0,400}?\btitle=\{/);
  });

  it("progress bars expose a numeric accessibilityValue (ProgressMeter, MacroBars)", () => {
    for (const name of ["ProgressMeter", "MacroBars"]) {
      const text = readFileSync(join(ROOT, `components/ui/${name}.tsx`), "utf8");
      expect(text, name).toMatch(/accessibilityValue=\{[\s\S]*?now: Math\.round\(p\.fraction \* 100\)/);
    }
  });

  it("the toast sits above the measured tab bar, not a hard-coded height", () => {
    const toast = readFileSync(join(ROOT, "components/ui/Toast.tsx"), "utf8");
    expect(toast).not.toMatch(/TAB_BAR\b/);
    expect(toast).toContain("tabBarHeight");
    expect(toast).toContain("isScreenReaderEnabled");
    const tabs = readFileSync(join(ROOT, "app/(tabs)/_layout.tsx"), "utf8");
    expect(tabs).toContain("useReportTabBarHeight");
  });

  it("nutrition entry forms chain the Return key (next ... done) in field order", () => {
    const chains: Array<[string, number[]]> = [
      ["components/nutrition/MealsSection.tsx", [0, 0, 0, 1, 2, 3, 4]],
      ["components/nutrition/QuickMealStep.tsx", [0, 1, 2, 3, 4]],
      ["components/nutrition/PickedFoodStep.tsx", [0]],
    ];
    for (const [file, order] of chains) {
      const text = readFileSync(join(ROOT, file), "utf8");
      expect(text, file).toContain("useFieldChain(");
      const used = [...text.matchAll(/\{\.\.\.chain\((\d+)\)\}/g)].map((m) => Number(m[1]));
      expect(used, file).toEqual(order);
    }
    const day = readFileSync(join(ROOT, "components/nutrition/NutritionDay.tsx"), "utf8");
    expect(day).toMatch(/useFieldChain\(weightIdx \+ \(waterEditable \? 2 : 1\), submit\)/);
    for (const idx of ["birthIdx", "heightIdx", "weightIdx", "weightIdx + 1"]) expect(day).toContain(`{...chain(${idx})}`);
  });

  it("useFieldChain: next on every field but the last, which is done and calls onLast", () => {
    const text = readFileSync(join(ROOT, "components/ui/keyboard.ts"), "utf8");
    expect(text).toContain('returnKeyType: last ? "done" : "next"');
    expect(text).toContain('submitBehavior: last ? "blurAndSubmit" : "submit"');
    expect(text).toContain("if (last) onLast();");
    expect(text).toContain("refs.current[index + 1]?.focus()");
  });

  it("Choice reads its hint with the label (hints can be disabled on iOS) and sits in a labelled radiogroup", () => {
    const parts = readFileSync(join(ROOT, "components/auth/parts.tsx"), "utf8");
    expect(parts).toContain("accessibilityLabel={hint ? `${label}. ${hint}` : label}");
    const witaj = readFileSync(join(ROOT, "app/witaj.tsx"), "utf8");
    expect(witaj).toMatch(/accessibilityRole="radiogroup" accessibilityLabel=\{t\("auth\.onboarding\.type\.title"\)\}/);
    expect(witaj).toMatch(/accessibilityRole="radiogroup" accessibilityLabel=\{t\("auth\.onboarding\.goal\.title"\)\}/);
  });

  it("LastWeekCard marks each day with a shape and a legend, not colour alone", () => {
    const card = readFileSync(join(ROOT, "components/plan/LastWeekCard.tsx"), "utf8");
    expect(card).toContain("complianceMark(s.status)");
    expect(card).toContain('t("dashboard.lastWeek.marksLegend")');
  });

  it("every main tab screen supports pull-to-refresh", () => {
    const tabs = ["app/(tabs)/index.tsx", "app/(tabs)/plan.tsx", "app/(tabs)/cele.tsx", "app/(tabs)/starty.tsx", "components/journal/JournalScreen.tsx", "components/nutrition/NutritionDay.tsx"];
    const missing = tabs.filter((file) => !/refreshControl=\{/.test(readFileSync(join(ROOT, file), "utf8")));
    expect(missing).toEqual([]);
  });
});
