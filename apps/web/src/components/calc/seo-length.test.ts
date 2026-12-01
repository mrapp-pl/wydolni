import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { CALCULATORS } from "./registry";

// Szablon tytułu strony: „%s · Wydolni” (app/layout.tsx).
const SUFFIX = ` · ${t("app.name")}`;
const MAX_TITLE = 60;
const MAX_DESCRIPTION = 160;

describe("metadane kalkulatorów (SEO)", () => {
  it.each(CALCULATORS.map((c) => [c.id] as const))("%s: tytuł z przyrostkiem ≤ 60, opis ≤ 160 znaków", (id) => {
    const title = t(`calc.calculators.${id}.title`);
    const description = t(`calc.calculators.${id}.description`);
    expect(`${title}${SUFFIX}`.length).toBeLessThanOrEqual(MAX_TITLE);
    expect(description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });
});
