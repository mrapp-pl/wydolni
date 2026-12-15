import { describe, expect, it } from "vitest";
import { formatParam, t } from "./index";

// QA matrix run (#926): Trends showed "21.6 km wobec 39.9 km" and "stosunek 1.2" — core passes plain numbers and the
// interpolation used String(), so the decimal point leaked into Polish text.
describe("number params in UI text", () => {
  it("use a decimal comma for non-integers", () => {
    expect(formatParam(21.6)).toBe("21,6");
    expect(formatParam(-0.5)).toBe("-0,5");
    expect(formatParam(1.25)).toBe("1,25");
  });

  it("leave integers and strings as they are", () => {
    expect(formatParam(2026)).toBe("2026");
    expect(formatParam(-46)).toBe("-46");
    expect(formatParam("4:57")).toBe("4:57");
    expect(formatParam("21.6")).toBe("21.6");
  });

  it("applies to week observations", () => {
    expect(t("nutrition.weekSummary.obs.VOLUME_DOWN", { pct: 46, km: 21.6, prevKm: 39.9 })).toBe(
      "Biegowych km o 46% mniej niż tydzień wcześniej (21,6 km wobec 39,9 km)",
    );
    expect(t("nutrition.weekSummary.obs.LOAD_STEADY", { ratio: 1.2 })).toBe("Obciążenie treningowe jest równe (stosunek 1,2)");
  });
});
