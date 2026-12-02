// Formatowanie wyników do wyświetlenia (serwer i klient). Liczy @wydolni/core; tu tylko składamy tekst.

import type { HrZone } from "@wydolni/core/zones";
import { t } from "@wydolni/ui-tokens/i18n";

export { formatPaceRange, formatTimeRange } from "@wydolni/core/calculators";

/** "do 143" / "od 196" / "163–173" ud./min. */
export function formatHrRange(zone: Pick<HrZone, "min" | "max">): string {
  if (zone.min === null && zone.max !== null) return t("calc.calculators.hrZones.upTo", { max: zone.max });
  if (zone.max === null && zone.min !== null) return t("calc.calculators.hrZones.from", { min: zone.min });
  return t("calc.calculators.hrZones.between", { min: zone.min ?? "", max: zone.max ?? "" });
}

export { formatSignedDuration } from "@wydolni/core/time";
