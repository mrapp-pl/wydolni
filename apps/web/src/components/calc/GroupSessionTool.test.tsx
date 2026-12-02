import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("") }));

import { GroupSessionTool } from "./GroupSessionTool";

/** The opening <input> tag of the field with this visible label. */
function inputFor(html: string, label: string): string {
  const id = html.match(new RegExp(`<label[^>]*for="([^"]+)"[^>]*>\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`))?.[1];
  expect(id, `label "${label}"`).toBeTruthy();
  return html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? "";
}

describe("GroupSessionTool numeric fields", () => {
  const html = renderToStaticMarkup(<GroupSessionTool />);

  it("reps, distance and rest open the numeric keyboard on phones", () => {
    for (const key of ["reps", "distance", "rest"] as const) {
      expect(inputFor(html, t(`calc.groupSession.${key}`)), key).toContain('inputMode="numeric"');
    }
  });
});
