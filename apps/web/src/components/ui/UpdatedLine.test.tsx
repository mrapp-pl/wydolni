import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { UpdatedLine } from "./UpdatedLine";

describe("UpdatedLine (#1938)", () => {
  it("shows the Warsaw time in a status region and a Refresh button", () => {
    const html = renderToStaticMarkup(<UpdatedLine updatedAt={Date.UTC(2026, 11, 8, 13, 5)} onRefresh={() => {}} />);
    expect(html).toContain('role="status"');
    expect(html).toContain(t("common.updatedAt", { time: "14:05" }));
    expect(html).toContain(t("common.refresh"));
    expect(html).toContain("<button");
  });

  it("renders nothing while loading (no timestamp yet)", () => {
    expect(renderToStaticMarkup(<UpdatedLine updatedAt={null} onRefresh={() => {}} />)).toBe("");
    expect(renderToStaticMarkup(<UpdatedLine updatedAt={Number.NaN} onRefresh={() => {}} />)).toBe("");
  });
});
