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
        .filter((m) => /accessibilityLabel=/.test(m[0]) && !/\baccessible\b|accessibilityRole=/.test(m[0]))
        .map(() => path),
    );
    expect(bad).toEqual([]);
  });

  it("Screen dismisses the keyboard on scroll and lets callers override it", () => {
    const screen = readFileSync(join(ROOT, "components/ui/Screen.tsx"), "utf8");
    const dismiss = screen.indexOf("keyboardDismissMode=");
    expect(dismiss).toBeGreaterThan(-1);
    expect(screen).toContain('Platform.OS === "ios" ? "interactive" : "on-drag"');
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
});
