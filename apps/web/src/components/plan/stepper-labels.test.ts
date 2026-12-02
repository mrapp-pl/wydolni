import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

const read = (rel: string) => readFileSync(join(__dirname, "../../../../", rel), "utf8");

describe("stepper accessible names", () => {
  it("week and month steppers have descriptive labels", () => {
    expect(t("plan.view.prevWeek")).toBe("Poprzedni tydzień");
    expect(t("plan.view.nextWeek")).toBe("Następny tydzień");
    expect(t("nutrition.export.prevMonth")).toBe("Poprzedni miesiąc");
    expect(t("nutrition.export.nextMonth")).toBe("Następny miesiąc");
  });

  it.each([
    "web/src/components/plan/PlanView.tsx",
    "mobile/src/app/(tabs)/plan.tsx",
    "mobile/src/components/nutrition/DayExtras.tsx",
  ])("%s uses no bare prev/next or ±1 labels", (file) => {
    const text = read(file);
    expect(text).not.toMatch(/t\("plan\.view\.(prev|next)"\)/);
    expect(text).not.toMatch(/[−+]1`/);
  });
});
