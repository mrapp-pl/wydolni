// "Usual meal" source of the phone add-meal screen: the user's recent foods as rows with a ±10 g stepper, a range for
// the total and one Save button that works without any change (the first row starts selected). No AI, no network.
// Numbers come from `@wydolni/core` (`reviewTotals`, `usualStartGrams`); saving stays in AddMeal.

import { useState } from "react";
import { View } from "react-native";
import { usualStartGrams } from "@wydolni/core/meal-review";
import { rangeFor, portionGramsFor, type PersonalPortion } from "@wydolni/core/personal-portions";
import { scaleFood } from "@wydolni/core/meals";
import type { Food } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { MealReviewStep, type ReviewItem } from "./MealReviewStep";
import type { PlateLine } from "./PlateMealStep";

export function UsualMealStep({
  foods,
  portions,
  saving,
  failed,
  onConfirm,
}: {
  /** Candidates in display order (eat-again first, then recent), already de-duplicated and capped. */
  foods: readonly Food[];
  portions: readonly PersonalPortion[];
  saving: boolean;
  failed: boolean;
  /** Resolves true once saved (the step then resets itself); false keeps the values for a retry. */
  onConfirm: (lines: PlateLine[]) => Promise<boolean>;
}) {
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [grams, setGrams] = useState<Record<string, number>>({});

  if (foods.length === 0) {
    return (
      <AppText tone="muted" variant="caption">
        {t("nutrition.add.usual.empty")}
      </AppText>
    );
  }

  const items: ReviewItem[] = foods.map((food, idx) => {
    const personal = portionGramsFor(portions, food.id, "g", 0);
    const start = usualStartGrams(personal.personal ? personal.grams : null, food.serving_g);
    const g = grams[food.id] ?? start;
    return {
      key: food.id,
      name: food.name,
      portion: t("nutrition.add.usual.portionG", { grams: g }),
      grams: g,
      include: included[food.id] ?? idx === 0,
      // A food of the user's own with per-100 g data: sure about the values, honest about the portion.
      confidence: rangeFor(portions, food.id, "g") ? "high" : "medium",
      nutrients: scaleFood(
        {
          kcal: food.kcal_per_100g,
          proteinG: food.protein_g_per_100g,
          carbsG: food.carbs_g_per_100g,
          fatG: food.fat_g_per_100g,
        },
        g,
      ),
    };
  });

  async function save() {
    const lines = items.filter((i) => i.include).map((i) => ({ food: foods.find((f) => f.id === i.key)!, grams: i.grams }));
    if (await onConfirm(lines)) {
      setIncluded({});
      setGrams({});
    }
  }

  return (
    <View style={{ gap: space.md }}>
      <AppText variant="caption" tone="muted">
        {t("nutrition.add.usual.hint")}
      </AppText>
      <MealReviewStep
        items={items}
        saving={saving}
        onToggle={(key, on) => setIncluded((prev) => ({ ...prev, [key]: on }))}
        onGrams={(key, g) => setGrams((prev) => ({ ...prev, [key]: g }))}
        onSave={() => void save()}
      />
      {failed ? (
        <AppText tone="bad" accessibilityLiveRegion="polite">
          {t("common.saveError")}
        </AppText>
      ) : null}
    </View>
  );
}
