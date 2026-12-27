import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { PLATE_MAX_ITEMS, PlateMealPanel } from "./PlateMealPanel";
import type { DayData, Repos } from "./model";

describe("PlateMealPanel", () => {
  it("starts with the hint and the food picker, with no weight fields or confirm button, and is not a nested form", () => {
    const html = renderToStaticMarkup(
      <PlateMealPanel data={{ day: "2026-12-08", foods: [], favorites: [], recent: [], portions: [] } as unknown as DayData} repos={{} as Repos} mealType="lunch" eatenAt={() => null} onSaved={() => {}} />,
    );
    expect(html).toContain(t("nutrition.add.plateMode.hint"));
    expect(html).toContain('role="status"');
    expect(html).not.toContain("<form");
    expect(html).not.toContain(t("nutrition.add.plateMode.plate"));
    expect(html).not.toContain(t("nutrition.add.plateMode.confirm"));
  });

  it("allows 2–4 foods", () => {
    expect(PLATE_MAX_ITEMS).toBe(4);
  });
});
