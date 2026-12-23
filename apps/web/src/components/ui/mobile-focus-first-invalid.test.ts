import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { focusFirstInvalid } from "../../../../mobile/src/lib/focus-first-invalid";

// #2244: after a failed save the phone form moves focus to the first invalid field (in form order).
const input = () => ({ current: { focus: vi.fn() } });

describe("focusFirstInvalid", () => {
  it("focuses the first field in form order that has an error, not the first key of the errors object", () => {
    const refs = { date: input(), time: input(), hr: input() };
    expect(focusFirstInvalid(["date", "time", "hr"] as const, { hr: "zły puls", time: "zła godzina" }, refs)).toBe(true);
    expect(refs.time.current.focus).toHaveBeenCalledTimes(1);
    expect(refs.hr.current.focus).not.toHaveBeenCalled();
    expect(refs.date.current.focus).not.toHaveBeenCalled();
  });

  it("skips fields that are not mounted and does nothing without errors", () => {
    const hr = input();
    expect(focusFirstInvalid(["time", "hr"] as const, { time: "x", hr: "y" }, { time: { current: null }, hr })).toBe(true);
    expect(hr.current.focus).toHaveBeenCalledTimes(1);
    expect(focusFirstInvalid(["time"] as const, {}, { time: input() })).toBe(false);
  });

  it("journal manual entry uses it with every validated field, the date included", () => {
    const src = readFileSync(new URL("../../../../mobile/src/components/journal/ManualForm.tsx", import.meta.url), "utf8");
    expect(src).toContain('const ERROR_ORDER: readonly ErrorKey[] = ["date", "time", "distance", "duration", "hr", "rpe", "unit"];');
    // after the render that shows the errors (focusing earlier lands on a field that is about to re-render)
    expect(src).toContain("focusFirstInvalid(ERROR_ORDER, errors, { date: dateRef, time: timeRef, distance: distanceRef, duration: durationRef, hr: hrRef, rpe: rpeRef, unit: unitRef });");
    expect(src).toContain("}, [errors]);");
    expect(src).toContain("inputRef={dateRef}");
  });

  it("own products form uses it in screen order", () => {
    const src = readFileSync(new URL("../../../../mobile/src/components/nutrition/MyFoods.tsx", import.meta.url), "utf8");
    expect(src).toContain('const FIELD_ORDER: readonly OwnFoodField[] = ["name", "kcal", "protein", "carbs", "fat", "serving", "piece"];');
    expect(src).toContain("focusFirstInvalid(FIELD_ORDER, errors, inputs.current);");
    expect(src).toContain("focusAfterErrors.current = true;");
  });

  it("race and profile forms focus their first invalid field after a failed save", () => {
    const race = readFileSync(new URL("../../../../mobile/src/app/(tabs)/starty.tsx", import.meta.url), "utf8");
    expect(race).toContain('focusFirstInvalid(["name", "date"] as const, { name: name.trim() === "", date: parseRaceDate(date) === null }, { name: nameRef, date: dateRef });');
    expect(race).toContain("inputRef={nameRef}");
    expect(race).toContain("inputRef={dateRef}");
    const profile = readFileSync(new URL("../../../../mobile/src/app/(tabs)/wiecej/profil.tsx", import.meta.url), "utf8");
    expect(profile).toContain('focusFirstInvalid(["year", "height"] as const, { year: !yearOk, height: !heightOk }, { year: yearRef, height: heightRef });');
    expect(profile).toContain("inputRef={yearRef}");
    expect(profile).toContain("inputRef={heightRef}");
  });

  it("scroll containers do not blur the focused field on the web build (RN-web runs on-drag on every scroll)", () => {
    for (const file of ["Screen.tsx", "BottomSheet.tsx"]) {
      const src = readFileSync(new URL(`../../../../mobile/src/components/ui/${file}`, import.meta.url), "utf8");
      expect(src).toContain('const KEYBOARD_DISMISS = Platform.OS === "ios" ? "interactive" : Platform.OS === "android" ? "on-drag" : "none";');
      expect(src).toContain("keyboardDismissMode={KEYBOARD_DISMISS}");
    }
  });
});
