import { formatClockMinutes } from "@wydolni/core/daylight";
import type { PreSessionCarbs } from "@wydolni/core/pre-session-carbs";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "./format";

/** "Przed mocnym treningiem o 16:30: 90 g węglowodanów…" (#2193): a fact from core, no verdict. */
export function PreSessionLine({ value }: { value: PreSessionCarbs }) {
  return (
    <p className="text-sm text-muted" data-testid="pre-session-carbs">
      {t("nutrition.preSession.line", { time: formatClockMinutes(value.sessionStartMin), carbs: fmt(value.carbsG, 0) })}
      {value.untimedMeals > 0 ? ` ${t("nutrition.preSession.untimed", { n: value.untimedMeals })}` : ""}
    </p>
  );
}
