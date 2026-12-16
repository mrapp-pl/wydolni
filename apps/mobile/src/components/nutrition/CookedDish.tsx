// "Utwórz z przepisu" on the phone (#2144): ingredients from own products with grams + the weight of the cooked dish
// → an ordinary own product with values per 100 g of the dish. The rule is in @wydolni/core/recipe-cooked; the
// ingredient list itself is not stored.

import { useState } from "react";
import { View } from "react-native";
import { recipePer100g } from "@wydolni/core/recipe-cooked";
import type { Food, NutritionRepo } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Chips, Note, fmt, readNumber } from "./parts";

type Row = { foodId: string; grams: string };

export function CookedDish({ foods, repo, onSaved, onCancel }: { foods: Food[]; repo: NutritionRepo; onSaved: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [weightText, setWeightText] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const byId = new Map(foods.map((f) => [f.id, f]));
  const parsed = rows.map((r) => ({ row: r, food: byId.get(r.foodId) ?? null, grams: readNumber(r.grams, 1, 5000) }));
  const ingredients = parsed
    .filter((p): p is typeof p & { food: Food; grams: number } => p.food !== null && p.grams !== null && Number.isFinite(p.grams))
    .map((p) => ({
      grams: p.grams,
      food: {
        kcal: p.food.kcal_per_100g,
        proteinG: p.food.protein_g_per_100g,
        carbsG: p.food.carbs_g_per_100g,
        fatG: p.food.fat_g_per_100g,
        fiberG: p.food.fiber_g_per_100g,
        sugarG: p.food.sugar_g_per_100g,
        saltG: p.food.salt_g_per_100g,
      },
    }));
  const weight = readNumber(weightText, 1, 50000);
  const weightBad = weight !== null && !Number.isFinite(weight);
  const result = ingredients.length > 0 && !weightBad ? recipePer100g(ingredients, weight) : null;
  const raw = fmt(ingredients.reduce((s, i) => s + i.grams, 0), 0);
  const gramsBad = parsed.some((p) => p.grams === null || !Number.isFinite(p.grams));
  const weightError = weightBad
    ? t("nutrition.errors.range", { min: 1, max: 50000 })
    : result && !result.ok && result.error !== "empty"
      ? t(result.error === "tooLight" ? "nutrition.cooked.tooLight" : "nutrition.cooked.tooHeavy", { raw })
      : undefined;
  const available = foods.filter((f) => !rows.some((r) => r.foodId === f.id));

  async function save() {
    setTried(true);
    if (busy || !name.trim() || rows.length === 0 || gramsBad || !result || !result.ok) return;
    const v = result.per100;
    setBusy(true);
    setFailed(false);
    try {
      await repo.addFood({
        name: name.trim(),
        kcal_per_100g: v.kcal,
        protein_g_per_100g: v.proteinG,
        carbs_g_per_100g: v.carbsG,
        fat_g_per_100g: v.fatG,
        fiber_g_per_100g: v.fiberG,
        sugar_g_per_100g: v.sugarG,
        salt_g_per_100g: v.saltG,
      });
      onSaved(name.trim());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.md }}>
      <AppText variant="caption" tone="muted">
        {t("nutrition.cooked.lead")}
      </AppText>
      <Field label={t("nutrition.cooked.name")} value={name} onChangeText={setName} error={tried && !name.trim() ? t("nutrition.errors.required") : undefined} />
      {parsed.map(({ row, food, grams }, i) => (
        <View key={row.foodId} style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Field
              label={`${t("nutrition.recipes.ingredient")} ${i + 1}: ${food?.name ?? ""} (${t("nutrition.recipes.grams")})`}
              value={row.grams}
              onChangeText={(v) => setRows((rs) => rs.map((r) => (r.foodId === row.foodId ? { ...r, grams: v } : r)))}
              keyboardType="decimal-pad"
              numeric
              error={tried && (grams === null || !Number.isFinite(grams)) ? t("nutrition.errors.range", { min: 1, max: 5000 }) : undefined}
            />
          </View>
          <Button
            label={t("nutrition.foods.mobile.remove")}
            variant="ghost"
            accessibilityLabel={`${t("nutrition.recipes.removeIngredient")}: ${food?.name ?? ""}`}
            onPress={() => setRows((rs) => rs.filter((r) => r.foodId !== row.foodId))}
          />
        </View>
      ))}
      {available.length > 0 ? (
        <Chips
          label={t("nutrition.recipes.addIngredient")}
          options={available.map((f) => ({ value: f.id, label: f.name }))}
          value={null}
          onChange={(id) => setRows((rs) => [...rs, { foodId: id, grams: "" }])}
        />
      ) : null}
      {tried && rows.length === 0 ? <Note text={t("nutrition.errors.pick")} tone="bad" /> : null}
      <Field
        label={t("nutrition.cooked.cookedWeight")}
        value={weightText}
        onChangeText={setWeightText}
        keyboardType="decimal-pad"
        numeric
        hint={t("nutrition.cooked.cookedHint", { raw })}
        error={weightError}
      />
      {result?.ok ? (
        <AppText accessibilityLiveRegion="polite">
          {t("nutrition.cooked.per100", { kcal: fmt(result.per100.kcal, 0), protein: fmt(result.per100.proteinG), carbs: fmt(result.per100.carbsG), fat: fmt(result.per100.fatG) })}
        </AppText>
      ) : null}
      {failed ? <Note text={t("common.saveError")} tone="bad" /> : null}
      <Button label={t("nutrition.cooked.save")} onPress={() => void save()} disabled={busy} />
      <Button label={t("nutrition.foods.mobile.cancel")} variant="ghost" onPress={onCancel} />
    </View>
  );
}
