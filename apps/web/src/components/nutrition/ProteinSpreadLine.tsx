"use client";

import type { ProteinDistribution } from "@wydolni/core/nutrition-week";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Icon } from "@/components/ui/Icon";
import { fmt } from "./format";

/** One neutral line when a finished day had most of its protein in a single meal; nothing otherwise (incl. today). */
export function ProteinSpreadLine({ spread }: { spread: ProteinDistribution | null }) {
  const dominant = spread?.dominant;
  if (!spread || !dominant) return null;
  const grams = spread.bySlot.find((r) => r.slot === dominant.slot)?.proteinG ?? 0;
  return (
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
  );
}
