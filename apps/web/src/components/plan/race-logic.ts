import { daysBetween } from "@wydolni/core/calendar";
import { tp, t } from "@wydolni/ui-tokens/i18n";

export const daysTo = (today: string, date: string) => daysBetween(today, date);

/** „za 12 dni”, „dziś”, „3 dni temu”. */
export function countdownText(today: string, date: string): string {
  const days = daysTo(today, date);
  return days > 0 ? tp("races.card.countdown", days) : days === 0 ? t("races.card.today") : tp("races.card.ago", -days);
}

/** Dystans startu jako wybór w formularzu. */
export type DistanceChoice = "k5" | "k10" | "hm" | "marathon" | "other";

export const DISTANCE_CHOICES: Record<Exclude<DistanceChoice, "other">, number> = {
  k5: 5,
  k10: 10,
  hm: 21.0975,
  marathon: 42.195,
};

export function distanceChoice(km: number | null): DistanceChoice {
  if (km === null) return "k10";
  for (const [k, v] of Object.entries(DISTANCE_CHOICES)) if (Math.abs(v - km) < 0.01) return k as DistanceChoice;
  return "other";
}
