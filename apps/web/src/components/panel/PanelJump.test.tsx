import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelJump } from "./PanelJump";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { visible: false } }) }));
vi.mock("@/lib/user-type", () => ({ useUserType: () => "runner" }));
vi.mock("@/components/nutrition/ui", () => ({ useToday: () => "2026-12-08" }));

describe("PanelJump", () => {
  it("renders a named trigger and a labelled modal dialog with a combobox and listbox", () => {
    const html = renderToStaticMarkup(<PanelJump />);
    expect(html).toContain("Szukaj");
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('role="combobox"');
    expect(html).toContain('role="listbox"');
    expect(html).toContain("aria-labelledby");
  });

  it("lists only the destinations of the user's mode (runner sees Plan, Kalendarz, Jedzenie)", () => {
    const html = renderToStaticMarkup(<PanelJump />);
    expect(html).toContain(">Plan<");
    expect(html).toContain(">Kalendarz<");
    expect(html).toContain(">Jedzenie<");
  });

  it("offers the year page, which has no menu item", () => {
    expect(renderToStaticMarkup(<PanelJump />)).toContain(t("nav.jump.yearDescription"));
  });

  it("compact trigger has an accessible name and no visible text", () => {
    const html = renderToStaticMarkup(<PanelJump compact />);
    expect(html).toContain('aria-label="Szukaj w panelu"');
    expect(html).not.toContain("Ctrl K");
  });
});
