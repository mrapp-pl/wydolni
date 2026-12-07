import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

// The three "adjust the plan" pills (feeling, less time, pause) share one disclosure so that, on a phone,
// the week is not pushed down by a wall of full-width buttons (#1207).
const src = readFileSync(join(__dirname, "PlanView.tsx"), "utf8");

describe("plan adjust menu", () => {
  it("has a Polish summary", () => {
    expect(t("plan.adapt.menu")).toBe("Dostosuj plan");
  });

  it("wraps the feeling, available-time and pause panels in one Disclosure", () => {
    const open = src.indexOf('<Disclosure summary={t("plan.adapt.menu")}>');
    const close = src.indexOf("</Disclosure>", open);
    expect(open).toBeGreaterThan(-1);
    const inside = src.slice(open, close);
    for (const panel of ["<FeelingPanel", "<AvailablePanel", "<PausePanel"]) expect(inside).toContain(panel);
    expect(inside).not.toContain("<GeneratorPanel");
  });
});
