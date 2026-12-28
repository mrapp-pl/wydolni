"use client";

import { MIN_MEALS_FOR_DAY_SPREAD, USEFUL_MEAL_PROTEIN_G, type ProteinDistribution } from "@wydolni/core/nutrition-week";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Icon } from "@/components/ui/Icon";
import { fmt } from "./format";

/** Neutral protein lines: how many meals reach a useful portion (2+ meals), and, for a finished day, a dominant meal. */
export function ProteinSpreadLine({ spread }: { spread: ProteinDistribution | null }) {
  if (!spread || spread.bySlot.length < MIN_MEALS_FOR_DAY_SPREAD) return null;
  const dominant = spread.dominant;
  const grams = dominant ? (spread.bySlot.find((r) => r.slot === dominant.slot)?.proteinG ?? 0) : 0;
  return (
    <>
      <p className="flex items-start gap-2 text-sm text-ink" data-testid="protein-useful-line">
        <Icon name="info" size={16} className="mt-0.5 shrink-0 text-muted" />
        <span>{t("nutrition.quality.proteinUseful", { threshold: USEFUL_MEAL_PROTEIN_G, count: spread.usefulMeals, total: spread.bySlot.length })}</span>
      </p>
      {dominant ? (
        <p className="flex items-start gap-2 text-sm text-ink" data-testid="protein-spread-line">
          <Icon name="info" size={16} className="mt-0.5 shrink-0 text-muted" />
          <span>
            {t("nutrition.quality.proteinSpread", {
              meal: t(`nutrition.meals.types.${dominant.slot}` as MessageKey).toLowerCase(),
              pct: dominant.sharePct,
              grams: fmt(grams, 0),
              total: fmt(spread.totalG, 0),
            })}
          </span>
        </p>
      ) : null}
    </>
  );
}
