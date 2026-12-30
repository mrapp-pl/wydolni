// "Usual meal" source of the phone add-meal screen: the user's recent foods as rows with a ±10 g stepper, a range for
// the total and one Save button that works without any change (the first row starts selected). No AI, no network.
// Numbers come from `@wydolni/core` (`reviewTotals`, `usualStartGrams`); saving stays in AddMeal.

import { useState } from "react";
import { View } from "react-native";
import { usualStartGrams } from "@wydolni/core/meal-review";
import { adjustPlateItem, splitPlateWeight } from "@wydolni/core/plate-weight";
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
  const [plateTotal, setPlateTotal] = useState<number | null>(null);
  const [plateText, setPlateText] = useState("");
  // Grams before the plate total was typed: every keystroke splits against these, so "6", "60", "600" keep the proportions.
  const [plateBase, setPlateBase] = useState<Record<string, number> | null>(null);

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

  const ticked = items.filter((i) => i.include);

  /** Weighing the plate once: the total is split across the ticked items in their current proportions. */
  function onPlateTotal(total: number) {
    const base = plateBase ?? Object.fromEntries(ticked.map((i) => [i.key, i.grams]));
    setPlateBase(base);
    // Less than a gram per product (an emptied field too) is no plate weight: go back to the grams from before.
    if (total < ticked.length) {
      setPlateTotal(null);
      setGrams((prev) => ({ ...prev, ...base }));
      return;
    }
    const parts = splitPlateWeight(
      total,
      ticked.map((i) => base[i.key] ?? i.grams),
    );
    setPlateTotal(parts.reduce((a, b) => a + b, 0));
    setGrams((prev) => ({ ...prev, ...Object.fromEntries(ticked.map((i, k) => [i.key, parts[k] ?? 0])) }));
  }

  /** Leaves whole-plate mode: the set of products changed or the meal was saved, so the typed weight no longer applies. */
  function clearPlate() {
    setPlateTotal(null);
    setPlateBase(null);
    setPlateText("");
  }

  /** One item changes: in plate mode the others rescale so the plate total stays; otherwise just that item. */
  function onItemGrams(key: string, g: number) {
    setPlateBase(null);
    const idx = ticked.findIndex((i) => i.key === key);
    if (plateTotal && idx >= 0) {
      const next = adjustPlateItem(
        ticked.map((i) => i.grams),
        idx,
        g,
        "fixedTotal",
      );
      setGrams((prev) => ({ ...prev, ...Object.fromEntries(ticked.map((i, k) => [i.key, Math.max(1, next[k] ?? 1)])) }));
      return;
    }
    setGrams((prev) => ({ ...prev, [key]: g }));
  }

  async function save() {
    const lines = items.filter((i) => i.include).map((i) => ({ food: foods.find((f) => f.id === i.key)!, grams: i.grams }));
    if (await onConfirm(lines)) {
      setIncluded({});
      setGrams({});
      clearPlate();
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
        onToggle={(key, on) => {
          clearPlate();
          setIncluded((prev) => ({ ...prev, [key]: on }));
        }}
        source={t("nutrition.add.usual.source")}
        plateText={plateText}
        onPlateText={(digits) => {
          setPlateText(digits);
          onPlateTotal(Number(digits));
        }}
        onPlateBlur={() => setPlateText(plateTotal ? String(plateTotal) : "")}
        onGrams={onItemGrams}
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
