import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

describe("meal edit form: guard against losing typed changes", () => {
  const src = readFileSync(new URL("./MealEditForm.tsx", import.meta.url), "utf8");

  it("asks only when something changed (isFormDirty) and guards closing the tab", () => {
    expect(src).toContain("isFormDirty(initial,");
    expect(src).toContain('addEventListener("beforeunload"');
    expect(src).toContain("dirty ? setConfirmingDiscard(true) : onDone()");
    expect(src).toContain("onClick={cancel}");
  });

  it("keeps the confirm dialog outside the form so its buttons never submit it", () => {
    expect(src.indexOf("</form>")).toBeLessThan(src.indexOf("<ConfirmDialog"));
  });

  it("has Polish copy for the prompt", () => {
    expect(t("nutrition.meals.discardConfirm")).toMatch(/Odrzucić/);
    expect(t("nutrition.meals.discardAction")).toBe("Odrzuć");
  });
});
