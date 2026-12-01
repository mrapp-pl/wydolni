import { describe, expect, it } from "vitest";
import { ADD_WORKOUT_HASH, wantsManualForm } from "./links";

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
