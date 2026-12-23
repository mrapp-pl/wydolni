import { describe, expect, it } from "vitest";
import { ADD_WORKOUT_HASH, addWorkoutHref, manualFormDay, showHeaderManualButton, wantsManualForm } from "./links";

describe("wantsManualForm", () => {
  it("rozpoznaje hash skrótu z pulpitu", () => {
    expect(wantsManualForm(ADD_WORKOUT_HASH)).toBe(true);
  });
  it("ignoruje inne i puste hashe", () => {
    expect(wantsManualForm("")).toBe(false);
    expect(wantsManualForm("#samopoczucie")).toBe(false);
    expect(wantsManualForm("#dodaj-cos")).toBe(false);
    expect(wantsManualForm("#dodaj=jutro")).toBe(false);
  });
  it("opens the form with the day from a calendar link", () => {
    const hash = new URL(addWorkoutHref("2026-12-01"), "https://example.test").hash;
    expect(wantsManualForm(hash)).toBe(true);
    expect(manualFormDay(hash)).toBe("2026-12-01");
    expect(manualFormDay(ADD_WORKOUT_HASH)).toBeNull();
    expect(manualFormDay(`${ADD_WORKOUT_HASH}=0000-01-01`)).toBeNull();
  });
});

describe("showHeaderManualButton", () => {
  it("przy pustym dzienniku chowa przycisk z nagłówka (akcja jest w pustym stanie)", () => {
    expect(showHeaderManualButton(false, 0)).toBe(false);
  });
  it("pokazuje go dopiero, gdy są wpisy (bez migania podczas wczytywania)", () => {
    expect(showHeaderManualButton(false, null)).toBe(false);
    expect(showHeaderManualButton(false, 3)).toBe(true);
  });
  it("chowa go, gdy formularz jest otwarty", () => {
    expect(showHeaderManualButton(true, 3)).toBe(false);
  });
});
