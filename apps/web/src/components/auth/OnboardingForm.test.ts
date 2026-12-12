import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { APP_MODULES } from "@wydolni/core/app-modules";
import { MODULE_LABELS } from "@/components/settings/ModulesSection";
import { ONBOARDING_STEPS } from "./OnboardingForm";

const source = readFileSync(new URL("./OnboardingForm.tsx", import.meta.url), "utf8");

describe("onboarding: zapowiedź zgadza się z formularzem", () => {
  it("liczba sekcji = ONBOARDING_STEPS, numerowane kolejno", () => {
    const steps = [...source.matchAll(/<Section step=\{(\d+)\}/g)].map((m) => Number(m[1]));
    expect(steps).toEqual(Array.from({ length: ONBOARDING_STEPS }, (_, i) => i + 1));
  });

  it("lead mówi „Sześć” i nie obiecuje trzech pytań", () => {
    expect(ONBOARDING_STEPS).toBe(6);
    expect(t("auth.onboarding.lead")).toMatch(/^Sześć /);
  });

  it("etykieta kroku", () => {
    expect(t("auth.onboarding.step", { n: 2, total: ONBOARDING_STEPS })).toBe("Krok 2 z 6");
  });

  it("krok modułów: tytuł, opis i etykieta każdego modułu istnieją, a wybór idzie przez saveModules", () => {
    expect(t("auth.onboarding.modules.title")).toBe("Z czego korzystasz?");
    expect(t("auth.onboarding.modules.lead")).not.toBe("auth.onboarding.modules.lead");
    for (const mod of APP_MODULES) { expect(t(MODULE_LABELS[mod].label)).not.toBe(MODULE_LABELS[mod].label); expect(t(MODULE_LABELS[mod].hint)).not.toBe(MODULE_LABELS[mod].hint); }
    expect(source).toContain("saveModules(modules)");
  });
});
