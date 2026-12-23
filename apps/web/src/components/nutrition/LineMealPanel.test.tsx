import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { LineMealPanel } from "./LineMealPanel";
import type { DayData, Repos } from "./model";

describe("LineMealPanel", () => {
  it("renders a labelled field, a parse button and a polite status region, with nothing to confirm yet", () => {
    const html = renderToStaticMarkup(
      <LineMealPanel data={{ day: "2026-12-08", foods: [] } as unknown as DayData} repos={{} as Repos} mealType="breakfast" eatenAt={() => null} onSaved={() => {}} />,
    );
    expect(html).toContain(t("nutrition.add.line.label"));
    expect(html).toContain(t("nutrition.add.line.parse"));
    expect(html).toContain('role="status"');
    expect(html).not.toContain("<form");
    expect(html).not.toContain(t("nutrition.add.line.matched"));
  });
});
