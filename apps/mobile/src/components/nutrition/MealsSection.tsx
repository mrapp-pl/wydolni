// Posiłki dnia na telefonie: pory z oceną 1–10, edycja i usuwanie wpisów, kopiowanie z wczoraj, zapis pory jako szablonu.

import { useState } from "react";
import { View } from "react-native";
import { addDays } from "@wydolni/core/local-day";
import { mealBalanceNotes } from "@wydolni/core/meal-score";
import { type AmountUnit, amountUnits } from "@wydolni/core/meals";
import { MEAL_TYPES, mealToItem, type Food, type Meal, type MealType, type NutritionRepo } from "@wydolni/data/nutrition";
import { foodEntry, type MealGroup } from "@wydolni/data/nutrition-day";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { attempt } from "@wydolni/data/attempt";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { Chips, Row, fmt, readNumber } from "./parts";

const UNITS: readonly string[] = ["g", "serving", "piece"];

function amountText(m: Meal): string | undefined {
  const grams = m.grams !== null ? t("nutrition.grams", { value: fmt(m.grams, 0) }) : null;
  const count =
    m.servings !== null && m.amount_unit === "piece"
      ? t("nutrition.meals.pieces", { value: fmt(m.servings) })
      : m.servings !== null && (m.amount_unit === "serving" || m.recipe_id)
        ? t("nutrition.meals.servings", { value: fmt(m.servings) })
        : null;
  return [count, grams].filter(Boolean).join(" · ") || undefined;
}

/** Edycja wpisu: z produktu — ilość (przeliczenie z produktu); inaczej nazwa i kcal. */
function MealEdit({ meal, foods, repo, onDone }: { meal: Meal; foods: Food[]; repo: NutritionRepo; onDone: () => void }) {
  const food = meal.food_id ? (foods.find((f) => f.id === meal.food_id) ?? null) : null;
  const initialUnit: AmountUnit = meal.amount_unit && UNITS.includes(meal.amount_unit) ? (meal.amount_unit as AmountUnit) : "g";
  const [mealType, setMealType] = useState<MealType>(meal.meal_type);
  const [unit, setUnit] = useState<AmountUnit>(initialUnit);
  const [amount, setAmount] = useState(fmt((initialUnit === "g" ? meal.grams : meal.servings) ?? 100).replace(/\s/g, ""));
  const [name, setName] = useState(meal.name);
  const [kcal, setKcal] = useState(fmt(meal.kcal ?? 0, 0).replace(/\s/g, ""));
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState(false);
  const a = readNumber(amount, 0.1, 5000);
  const k = readNumber(kcal, 0, 10000);
  const entry = food && a !== null && !Number.isNaN(a) ? foodEntry(food, a, unit) : null;
  const units = food ? amountUnits({ servingG: food.serving_g, pieceG: food.piece_g }) : [];

  async function save() {
    setTried(true);
    const base = { ...mealToItem(meal), day: meal.day, meal_type: mealType };
    let write: () => Promise<unknown>;
    if (food) {
      if (!entry) return;
      write = () => repo.updateMeal(meal.id, { ...base, name: food.name, ...entry });
    } else {
      if (!name.trim() || k === null || Number.isNaN(k)) return;
      write = () => repo.updateMeal(meal.id, { ...base, name, kcal: k });
    }
    const result = await attempt(write);
    // On failure the form stays open with the user's input.
    setFailed(!result.ok);
    if (result.ok) onDone();
  }

  return (
    <View style={{ gap: space.sm, paddingVertical: space.sm }}>
      <AppText variant="label">{t("nutrition.meals.editTitle")}</AppText>
      <Chips label={t("nutrition.add.mealType")} options={MEAL_TYPES.map((m) => ({ value: m, label: t(`nutrition.meals.types.${m}`) }))} value={mealType} onChange={setMealType} />
      {food ? (
        <>
          {units.length > 1 ? (
            <Chips
              label={t("nutrition.add.unit")}
              options={units.map((u) => ({ value: u, label: t(`nutrition.add.units.${u}`, { grams: fmt((u === "serving" ? food.serving_g : food.piece_g) ?? 0) }) }))}
              value={unit}
              onChange={(u) => {
                setUnit(u);
                setAmount(u === "g" ? "100" : "1");
              }}
            />
          ) : null}
          <Field
            label={t("nutrition.add.amount")}
            keyboardType="decimal-pad"
            numeric
            value={amount}
            onChangeText={setAmount}
            error={tried && !entry ? t("nutrition.errors.number") : undefined}
          />
          {entry ? <AppText variant="number">{t("nutrition.kcal", { value: fmt(entry.kcal, 0) })}</AppText> : null}
        </>
      ) : (
        <>
          <Field label={t("nutrition.add.name")} marker="required" value={name} onChangeText={setName} error={tried && !name.trim() ? t("nutrition.errors.required") : undefined} />
          <Field
            label={t("nutrition.add.kcal")}
            keyboardType="decimal-pad"
            numeric
            value={kcal}
            onChangeText={setKcal}
            error={tried && (k === null || Number.isNaN(k)) ? t("nutrition.errors.number") : undefined}
          />
        </>
      )}
      {failed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      <Button label={t("nutrition.meals.save")} onPress={() => void save()} />
      <Button label={t("nutrition.cancel")} variant="secondary" onPress={onDone} />
    </View>
  );
}

export function MealsSection({ day, groups, foods, repo, onSaved }: { day: string; groups: MealGroup[]; foods: Food[]; repo: NutritionRepo; onSaved: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [copyWhat, setCopyWhat] = useState<"all" | MealType>("all");
  const [templateFor, setTemplateFor] = useState<MealType | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  async function copyYesterday() {
    const before = new Set((await repo.mealsForDay(day)).map((m) => m.id));
    const count = await repo.copyMeals(addDays(day, -1), day, { fromType: copyWhat === "all" ? null : copyWhat });
    setStatus(count > 0 ? t("nutrition.meals.copied", { count }) : t("nutrition.meals.copyNothing"));
    if (count > 0) {
      toast.show({
        message: t("nutrition.meals.copied", { count }),
        undoLabel: t("common.undo"),
        onUndo: () =>
          void repo
            .mealsForDay(day)
            .then((now) => Promise.all(now.filter((m) => !before.has(m.id)).map((m) => repo.removeMeal(m.id))))
            .then(() => {
              setStatus(null);
              onSaved();
            })
            .catch(() => setError(t("common.undoError"))),
      });
    }
    onSaved();
  }

  function removeMeal(m: Meal) {
    void repo
      .removeMeal(m.id)
      .then(() => {
        toast.show({
          message: t("nutrition.meals.removed", { name: m.name }),
          undoLabel: t("common.undo"),
          onUndo: () =>
            void repo
              .addMeal({ ...mealToItem(m), day: m.day, meal_type: m.meal_type })
              .then(onSaved)
              .catch(() => setError(t("common.undoError"))),
        });
        onSaved();
      })
      .catch(() => setError(t("common.deleteError")));
  }

  async function saveTemplate(group: MealGroup) {
    const name = templateName.trim() || t(`nutrition.meals.types.${group.type}`);
    const result = await attempt(() => repo.saveTemplate(name, group.type, group.meals.map(mealToItem)));
    if (!result.ok) {
      setError(t("common.saveError"));
      return;
    }
    setError(null);
    setTemplateFor(null);
    setStatus(t("nutrition.meals.templateSaved", { name }));
    onSaved();
  }

  return (
    <Card>
      <AppText variant="title">{t("nutrition.meals.title")}</AppText>
      {groups.length === 0 ? <AppText tone="muted">{t("nutrition.meals.empty")}</AppText> : null}
      {groups.map((g) => {
        const reasons = mealBalanceNotes(g.score);
        return (
          <View key={g.type} style={{ gap: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <AppText variant="label" style={{ flex: 1 }}>
                {t(`nutrition.meals.types.${g.type}`)}
              </AppText>
              <AppText variant="number" tone="muted" numberOfLines={1}>
                {t("nutrition.kcal", { value: fmt(g.totals.kcal, 0) })}
              </AppText>
            </View>
            {reasons.length > 0 ? (
              <AppText variant="caption" tone="muted">
                {reasons.map((code) => t(`nutrition.quality.reasons.${code}`)).join(" · ")}
              </AppText>
            ) : null}
            {g.meals.map((m) =>
              editing === m.id ? (
                <MealEdit
                  key={m.id}
                  meal={m}
                  foods={foods}
                  repo={repo}
                  onDone={() => {
                    setEditing(null);
                    onSaved();
                  }}
                />
              ) : (
                <Row
                  key={m.id}
                  title={m.name}
                  detail={amountText(m)}
                  value={t("nutrition.kcal", { value: fmt(m.kcal ?? 0, 0) })}
                  onEdit={() => setEditing(m.id)}
                  editLabel={t("nutrition.meals.edit", { name: m.name })}
                  removeLabel={t("nutrition.removeItem", { name: m.name })}
                  onRemove={() => removeMeal(m)}
                />
              ),
            )}
            {templateFor === g.type ? (
              <View style={{ gap: space.sm }}>
                <Field label={t("nutrition.meals.templateName")} value={templateName} placeholder={t(`nutrition.meals.types.${g.type}`)} onChangeText={setTemplateName} />
                <Button label={t("nutrition.meals.saveTemplate")} variant="secondary" onPress={() => void saveTemplate(g)} />
                <Button label={t("nutrition.cancel")} variant="ghost" onPress={() => setTemplateFor(null)} />
              </View>
            ) : (
              <Button
                label={t("nutrition.meals.saveTemplate")}
                variant="ghost"
                accessibilityLabel={t("nutrition.meals.saveTemplateFor", { meal: t(`nutrition.meals.types.${g.type}`) })}
                onPress={() => {
                  setTemplateName("");
                  setTemplateFor(g.type);
                }}
              />
            )}
          </View>
        );
      })}
      <View style={{ gap: space.sm }}>
        <Chips
          label={t("nutrition.meals.copyWhat")}
          options={[{ value: "all" as const, label: t("nutrition.meals.copyAll") }, ...MEAL_TYPES.map((m) => ({ value: m, label: t(`nutrition.meals.types.${m}`) }))]}
          value={copyWhat}
          onChange={setCopyWhat}
        />
        <Button label={t("nutrition.meals.copyFromYesterday")} variant="secondary" onPress={() => void copyYesterday()} />
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {status ? (
        <AppText accessibilityLiveRegion="polite">{status}</AppText>
      ) : null}
    </Card>
  );
}
