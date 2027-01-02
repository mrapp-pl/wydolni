import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { addDays } from "@wydolni/core/calendar";
import { dayBalance, mealTotals } from "@wydolni/core/meals";
import { WATER, waterProgress } from "@wydolni/core/water";
import { createConsentsRepo } from "@wydolni/data/consents";
import { activeGoalEnergy, goalChangeOn } from "@wydolni/data/goal-energy";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { resolveNutritionDay } from "@wydolni/data/nutrition-day";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { strengthDayMinutes } from "@wydolni/data/strength-calendar";
import { store } from "@/lib/data";
import { useStrengthOn } from "@/lib/coaching";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { Bar, Note, fmt } from "./parts";

const nutrition = createNutritionRepo(store);
const wellness = createWellnessRepo(store);
const consents = createConsentsRepo(store);

interface FoodToday {
  eatenKcal: number;
  targetKcal: number | null;
  remaining: number | null;
  ratio: number;
  proteinEaten: number;
  proteinTarget: number | null;
  waterMl: number;
  waterTargetMl: number;
}

async function loadFoodToday(today: string, strengthOn: boolean): Promise<FoodToday | null> {
  // Nutrition diary is health data (art. 9 GDPR): no card without the nutrition consent.
  if (!(await consents.isGranted("nutrition_data"))) return null;
  const health = await consents.isGranted("health_data");
  const [meals, waterMl, settings, profile, nutritionDay, planDays, activities, wellnessRows, goal, week] = await Promise.all([
    nutrition.mealsForDay(today),
    nutrition.waterFor(today),
    nutrition.getSettings(),
    nutrition.profileBody(),
    nutrition.getDay(today),
    nutrition.planDaysFor(today),
    nutrition.activitiesFor(today),
    health ? wellness.range(addDays(today, -35), today) : Promise.resolve([]),
    health ? activeGoalEnergy(store, today) : Promise.resolve(null),
    nutrition.weekFor(today),
  ]);
  // Same day model as the Food screen, so both show one number.
  const strength = strengthOn ? await strengthDayMinutes(store, today, activities, true) : null;
  const resolved = resolveNutritionDay({
    strength,
    day: today,
    settings,
    profile,
    nutritionDay,
    planDays,
    activities,
    wellness: wellnessRows,
    goalKcalChange: goalChangeOn(goal, today),
    goalFrom: goal?.from ?? null,
    week,
  });
  const eaten = mealTotals(meals);
  const balance = resolved.target ? dayBalance(resolved.target.kcal, eaten.kcal) : null;
  return {
    eatenKcal: eaten.kcal,
    targetKcal: resolved.target?.kcal ?? null,
    remaining: balance?.remaining ?? null,
    ratio: balance?.ratio ?? 0,
    proteinEaten: eaten.proteinG,
    proteinTarget: resolved.target?.macros.proteinG ?? null,
    waterMl,
    waterTargetMl: resolved.waterTargetMl,
  };
}

/**
 * Compact "how much can I still eat" card for the phone Today screen (parity with the web Today food section):
 * kcal eaten / target / left, protein progress and a water quick-add. Numbers come from the same day model as the
 * Food screen; hidden without the nutrition consent or when loading fails (the card is optional).
 */
export function TodayFoodCard({ today }: { today: string }) {
  const [food, setFood] = useState<FoodToday | null>(null);
  const [version, setVersion] = useState(0);
  const strengthOn = useStrengthOn().on;

  useEffect(() => {
    let alive = true;
    loadFoodToday(today, strengthOn).then(
      (loaded) => alive && setFood(loaded),
      () => alive && setFood(null),
    );
    return () => {
      alive = false;
    };
  }, [today, version, strengthOn]);

  const [waterSaving, setWaterSaving] = useState(false);
  const [waterError, setWaterError] = useState(false);
  const addWater = useCallback(
    (ml: number) => {
      if (waterSaving) return;
      setWaterSaving(true);
      setWaterError(false);
      // Refresh only after a successful write, so the total never shows an unsaved amount.
      nutrition.addWater(today, ml).then(
        () => {
          setWaterSaving(false);
          setVersion((v) => v + 1);
        },
        () => {
          setWaterSaving(false);
          setWaterError(true);
        },
      );
    },
    [today, waterSaving],
  );

  if (!food) return null;
  const water = waterProgress(food.waterMl, food.waterTargetMl);
  const over = food.remaining !== null && food.remaining < 0;
  const quickMl = WATER.glassMl;

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <IconTile icon="nutrition" domain="food" size={44} />
        <View style={{ flex: 1 }}>
          <AppText variant="caption" tone="muted">{t("dashboard.tiles.kcal.label")}</AppText>
      <AppText variant="heading" accessibilityLiveRegion="polite">
        {food.targetKcal !== null ? `${fmt(food.eatenKcal, 0)} / ${fmt(food.targetKcal, 0)} ${t("dashboard.tiles.kcal.unit")}` : `${fmt(food.eatenKcal, 0)} ${t("dashboard.tiles.kcal.unit")}`}
      </AppText>
        </View>
      </View>
      {food.targetKcal !== null && food.remaining !== null ? (
        <View style={{ gap: space.xs }}>
          <Bar value={food.ratio} tone={over ? "warn" : "food"} />
          <AppText tone="muted">
            {over ? t("dashboard.tiles.kcal.over", { kcal: fmt(-food.remaining, 0) }) : t("dashboard.tiles.kcal.left", { kcal: fmt(food.remaining, 0) })}
          </AppText>
        </View>
      ) : null}
      {food.proteinTarget !== null && food.proteinTarget > 0 ? (
        <View style={{ gap: space.xs }}>
          <Bar value={food.proteinEaten / food.proteinTarget} tone="food" />
          <AppText tone="muted">{`${t("nutrition.macros.protein")}: ${fmt(food.proteinEaten, 0)} / ${fmt(food.proteinTarget, 0)} g`}</AppText>
        </View>
      ) : null}
      <View style={{ gap: space.xs }}>
        {water.target > 0 ? <Bar value={water.ratio} tone="body" /> : null}
        <AppText tone="muted" accessibilityLiveRegion="polite">
          {water.target > 0
            ? `${t("nutrition.water.title")}: ${t("nutrition.water.progress", { ml: fmt(water.ml, 0), target: fmt(water.target, 0) })}`
            : `${t("nutrition.water.title")}: ${fmt(water.ml, 0)} ml`}
        </AppText>
      </View>
      {waterError ? <Note text={t("common.saveError")} tone="bad" /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("nutrition.water.add", { ml: quickMl })} variant="secondary" accessibilityLabel={t("nutrition.water.addLabel", { ml: quickMl })} disabled={waterSaving} onPress={() => addWater(quickMl)} />
        <Button label={t("nutrition.quickLog.meal")} variant="secondary" onPress={() => router.navigate("/zywienie?focus=meal")} />
      </View>
    </Card>
  );
}
