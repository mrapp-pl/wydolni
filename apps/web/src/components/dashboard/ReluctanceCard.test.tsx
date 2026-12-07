import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ENERGY_OPTIONS, TIME_OPTIONS, WEATHER_OPTIONS } from "@wydolni/core/today-decision";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { ReluctanceCard } from "./ReluctanceCard";

describe("ReluctanceCard (#1277)", () => {
  it("initially shows only the button (no questions, nothing stored or sent)", () => {
    const html = renderToStaticMarkup(<ReluctanceCard />);
    expect(html).toContain(t("dashboard.reluctance.open"));
    expect(html).not.toContain(t("dashboard.reluctance.result"));
    expect(html).not.toContain("<input");
  });
});

describe("shared copy of the web and phone cards (#1225)", () => {
  it("every answer option has a translated label (a missing key would show the raw key)", () => {
    const keys = [
      ...TIME_OPTIONS.map((v): MessageKey => `dashboard.reluctance.timeOption.${v}`),
      ...ENERGY_OPTIONS.map((v): MessageKey => `dashboard.reluctance.energyOption.${v}`),
      ...WEATHER_OPTIONS.map((v): MessageKey => `dashboard.reluctance.weatherOption.${v}`),
    ];
    for (const key of keys) {
      const label = t(key);
      expect(label).not.toBe(key);
      expect(label.length).toBeGreaterThan(0);
    }
  });
});
