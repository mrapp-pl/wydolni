import { describe, expect, it } from "vitest";
import { t, tp } from "./index";

const text = (run: number, rest: number) =>
  t("plany.common.restText", {
    runDays: tp("plany.common.dayCount", run),
    restDays: tp("plany.common.dayCount", rest),
    days: "x",
  });

describe("plany.common.restText plurals", () => {
  it("uses the singular for 1 day", () => {
    expect(text(1, 1)).toContain("biegasz 1 dzień, a wolne masz 1 dzień (x)");
  });
  it("uses the plural for 2 and 5 days", () => {
    expect(text(2, 5)).toContain("biegasz 2 dni, a wolne masz 5 dni (x)");
  });
  it("leaves no unresolved placeholders", () => {
    expect(text(3, 4)).not.toMatch(/\{\w+\}/);
  });
});
