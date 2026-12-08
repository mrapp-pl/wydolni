import { describe, expect, it } from "vitest";
import { ADD_WORKOUT_HASH, showHeaderManualButton, wantsManualForm } from "./links";

describe("wantsManualForm", () => {
  it("rozpoznaje hash skrótu z pulpitu", () => {
    expect(wantsManualForm(ADD_WORKOUT_HASH)).toBe(true);
  });
  it("ignoruje inne i puste hashe", () => {
    expect(wantsManualForm("")).toBe(false);
    expect(wantsManualForm("#samopoczucie")).toBe(false);
    expect(wantsManualForm("#dodaj-cos")).toBe(false);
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
