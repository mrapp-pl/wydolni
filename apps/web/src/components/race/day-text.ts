import type { RaceDayItem } from "@wydolni/core/race-day";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

/** Tekst pozycji planu dnia startu (wspólny dla karty startu i huba wyścigu). */
export function dayItemText(item: RaceDayItem): string {
  const c = item.carbsG;
  switch (item.kind) {
    case "breakfast":
      return c ? t(item.light ? "races.day.item.breakfastLight" : "races.day.item.breakfast", c) : t("races.day.item.meal");
    case "meal":
      return c ? t("races.day.item.mealCarbs", c) : t("races.day.item.meal");
    case "snack":
      return t("races.day.item.snack", c ?? { min: 30, max: 50 });
    case "coffee":
      return t("races.day.item.coffee", { mg: item.caffeineMg ?? 0 });
    case "fluids":
      return t("races.day.item.fluids", item.fluidsMl ?? { min: 400, max: 500 });
    case "preFuel":
      return t("races.day.item.preFuel", c ?? { min: 20, max: 25 });
    case "warmup":
      return t("races.day.item.warmup", { min: item.durationMin ?? 15 });
    default:
      return t(`races.day.item.${item.kind}` as MessageKey);
  }
}
