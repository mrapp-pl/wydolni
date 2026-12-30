// Review step of a recognised meal on the phone: one row per item with a ±10 g stepper, a range for the total and one
// Save button that works without any change. Presentational only: the numbers come from `@wydolni/core/meal-review`.

import { View } from "react-native";
import { reviewTotals, type ReviewRow } from "@wydolni/core/meal-review";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { PortionStepper } from "@/components/ui/PortionStepper";
import { Field } from "@/components/ui/Field";
import { RangeValue } from "@/components/ui/RangeValue";

export interface ReviewItem extends ReviewRow {
  key: string;
  name: string;
  portion: string;
  grams: number;
}

export function MealReviewStep({
  items,
  saving,
  onToggle,
  onGrams,
  onPlateText,
  onPlateBlur,
  plateText = "",
  source = t("nutrition.ai.review.source"),
  onSave,
}: {
  items: readonly ReviewItem[];
  saving: boolean;
  onToggle: (key: string, include: boolean) => void;
  onGrams: (key: string, grams: number) => void;
  /** When given and two or more products are ticked, shows the "weigh the whole plate" field. */
  onPlateText?: (digits: string) => void;
  onPlateBlur?: () => void;
  /** Text of that field, owned by the caller: ticking a product keeps the keyboard open, so a copy here would go stale. */
  plateText?: string;
  /** Where the products came from, shown under the total (default: a photo). */
  source?: string;
  onSave: () => void;
}) {
  const included = items.filter((i) => i.include && i.nutrients !== null).length;
  const totals = reviewTotals(items);
  return (
    <View style={{ gap: space.md }}>
      <AppText variant="label">{t("nutrition.ai.review.title")}</AppText>
      {items.map((item) => (
        <View key={item.key} style={{ gap: space.xs }}>
          <Checkbox
            checked={item.include && item.nutrients !== null}
            disabled={item.nutrients === null}
            onChange={(next) => onToggle(item.key, next)}
            label={t("nutrition.ai.review.row", { name: item.name, portion: item.portion })}
          />
          <AppText variant="caption" tone="muted">
            {t(`nutrition.ai.confidence.${item.confidence}`)}
            {item.nutrients === null ? ` · ${t("nutrition.ai.noMatch")}` : ""}
          </AppText>
          {item.include && item.nutrients !== null ? (
            <PortionStepper
              label={t("nutrition.ai.review.grams", { name: item.name })}
              decreaseLabel={t("nutrition.ai.review.less", { name: item.name })}
              increaseLabel={t("nutrition.ai.review.more", { name: item.name })}
              value={item.grams}
              min={1}
              max={3000}
              onChange={(g) => onGrams(item.key, g)}
            />
          ) : null}
        </View>
      ))}
      {onPlateText && included >= 2 ? (
        <Field
          label={t("nutrition.ai.review.plateLabel")}
          hint={t("nutrition.ai.review.plateHint")}
          numeric
          keyboardType="number-pad"
          value={plateText}
          // Applied as you type: "Zapisz" works with the keyboard still open, so waiting for blur would save old grams.
          onChangeText={(v) => onPlateText(v.replace(/[^0-9]/g, "").slice(0, 5))}
          onBlur={onPlateBlur}
        />
      ) : null}
      {totals.kcal ? (
        <View accessible accessibilityLiveRegion="polite">
          <RangeValue
            low={totals.kcal.low}
            high={totals.kcal.high}
            unit={t("nutrition.kcalUnit")}
            source={source}
            confidence={t("nutrition.ai.totalConfidence", { level: t(`nutrition.ai.totalLevel.${totals.kcal.confidence}`) })}
          />
        </View>
      ) : (
        <AppText variant="caption" tone="muted">
          {t("nutrition.ai.review.nothingToSave")}
        </AppText>
      )}
      <Button label={t("nutrition.ai.review.save")} onPress={onSave} disabled={saving || totals.count === 0} />
    </View>
  );
}
