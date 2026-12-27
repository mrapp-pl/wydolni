"use client";

import { useEffect, useState, type FormEvent } from "react";
import { isFormDirty } from "@wydolni/core/form-dirty";
import type { AmountUnit } from "@wydolni/core/meals";
import { mealTimeInputOf, mealTimeToIso, parseMealTime } from "@wydolni/core/eating-window";
import { mealDayChoices, parseMealDay, localDay } from "@wydolni/core/local-day";
import { scaleNutrients, toMealValues } from "@wydolni/core/meals";
import { MEAL_TYPES, mealToItem, type Meal, type MealType } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SaveError } from "@/components/ui/SaveError";
import { useSave } from "@/components/ui/useSave";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { AmountFields, entryNutrients, errorText, Preview, useAmount } from "./entry";
import { checkNumber, editedValue, servingsField, toField } from "./format";
import { type DayData, type Repos, recipeServing } from "./model";
import { Select } from "./ui";

type Props = { meal: Meal; data: DayData; repos: Repos; onDone: () => void };

const UNITS: readonly string[] = ["g", "serving", "piece"];

/**
 * Edycja wpisu. Zmiana samej pory albo dnia nie rusza ilości ani wartości wpisu. Z produktu: nowa ilość (g / porcje / sztuki) przelicza wartości z aktualnego produktu.
 * Z przepisu: nowa liczba porcji. Wpis ręczny albo z usuniętego produktu: nazwa, kcal i makro wprost.
 */
export function MealEditForm({ meal, data, repos, onDone }: Props) {
  const food = meal.food_id ? (data.foods.find((f) => f.id === meal.food_id) ?? null) : null;
  const recipe = !food && meal.recipe_id ? (data.recipes.find((r) => r.id === meal.recipe_id) ?? null) : null;
  const unit: AmountUnit = meal.amount_unit && UNITS.includes(meal.amount_unit) ? (meal.amount_unit as AmountUnit) : "g";
  const initialAmount = unit === "g" ? meal.grams : meal.servings;
  const amount = useAmount(food, initialAmount ? { amount: initialAmount, unit } : undefined);
  const [mealType, setMealType] = useState<MealType>(meal.meal_type);
  const [servingsText, setServingsText] = useState(servingsField(meal.servings ?? 1));
  const [manual, setManual] = useState({
    name: meal.name,
    kcal: toField(meal.kcal, 0),
    protein: toField(meal.protein_g),
    carbs: toField(meal.carbs_g),
    fat: toField(meal.fat_g),
  });
  const [dayText, setDayText] = useState(meal.day);
  const initialTime = mealTimeInputOf(meal.day, meal.eaten_at);
  const [timeText, setTimeText] = useState(initialTime);
  const [submitted, setSubmitted] = useState(false);
  const day = parseMealDay(dayText);
  // Niezapisane zmiany: Anuluj i zamknięcie karty pytają o potwierdzenie; nietknięty formularz zamyka się bez pytania.
  const [initial] = useState({
    mealType: meal.meal_type,
    servings: servingsField(meal.servings ?? 1),
    name: meal.name,
    kcal: toField(meal.kcal, 0),
    protein: toField(meal.protein_g),
    carbs: toField(meal.carbs_g),
    fat: toField(meal.fat_g),
    day: meal.day,
    time: initialTime,
    amount: unit === "g" ? toField(initialAmount ?? 0) : servingsField(initialAmount ?? 0),
    unit,
  });
  const dirty = isFormDirty(initial, {
    mealType,
    servings: servingsText,
    ...manual,
    day: dayText,
    time: timeText,
    amount: food ? amount.amountText : initial.amount,
    unit: food ? amount.unit : initial.unit,
  });
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const cancel = () => (dirty ? setConfirmingDiscard(true) : onDone());

  const servings = checkNumber(servingsText, 0.1, 50, true);
  const recipePreview = recipe && servings.value !== null ? scaleNutrients(recipeServing(recipe, data.foods).perServing, servings.value) : null;
  // The entry keeps the amount and values it was saved with until the user changes the amount: the fields show rounded
  // numbers, and the product may have been edited since.
  const sameAmount = food ? amount.unit === unit && amount.amountText === initial.amount : servingsText === initial.servings;
  const storedValues = sameAmount ? entryNutrients(mealToItem(meal)) : null;
  const checks = {
    kcal: checkNumber(manual.kcal, 0, 10000, true),
    protein: checkNumber(manual.protein, 0, 1000),
    carbs: checkNumber(manual.carbs, 0, 1000),
    fat: checkNumber(manual.fat, 0, 1000),
  };

  const save = useSave();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    if (!day || !parseMealTime(timeText).ok) return;
    // Untouched time on the same day: keep the stored value as it is (it may be after midnight, which the field cannot show).
    const eaten_at = timeText === initialTime && day === meal.day ? undefined : mealTimeToIso(day, timeText);
    const base = { ...mealToItem(meal), day, meal_type: mealType, eaten_at };
    let patch: Parameters<Repos["nutrition"]["updateMeal"]>[1];
    if (food) {
      if (!amount.entry) return;
      patch = sameAmount ? base : { ...base, name: food.name, ...amount.entry };
    } else if (recipe) {
      if (!recipePreview || servings.value === null) return;
      patch = sameAmount ? base : { ...base, servings: servings.value, amount_unit: "serving", ...toMealValues(recipePreview), kcal: recipePreview.kcal };
    } else {
      if (!manual.name.trim() || Object.values(checks).some((c) => c.error)) return;
      patch = {
        ...base,
        name: manual.name,
        kcal: editedValue(manual.kcal, checks.kcal.value, meal.kcal, 0) ?? 0,
        protein_g: editedValue(manual.protein, checks.protein.value, meal.protein_g),
        carbs_g: editedValue(manual.carbs, checks.carbs.value, meal.carbs_g),
        fat_g: editedValue(manual.fat, checks.fat.value, meal.fat_g),
      };
    }
    if (await save.run(() => repos.nutrition.updateMeal(meal.id, patch))) onDone();
  }

  return (
    <>
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 rounded-control border border-line bg-surface p-3" aria-label={t("nutrition.meals.editTitle")} noValidate>
      <Select label={t("nutrition.add.mealType")} value={mealType} onChange={(e) => setMealType(e.target.value as MealType)} className="max-w-xs">
        {MEAL_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(`nutrition.meals.types.${type}`)}
          </option>
        ))}
      </Select>

      <Field
        label={t("nutrition.add.mealTime")}
        hint={t("nutrition.add.mealTimeHint")}
        type="time"
        value={timeText}
        onChange={(e) => setTimeText(e.target.value)}
        error={submitted && !parseMealTime(timeText).ok ? t("nutrition.add.mealTimeInvalid") : undefined}
        className="max-w-xs"
      />

      <div className="flex flex-col gap-2">
        <Field
          label={t("nutrition.meals.day")}
          type="date"
          value={dayText}
          onChange={(e) => setDayText(e.target.value)}
          error={submitted && !day ? t("nutrition.meals.dayInvalid") : undefined}
          className="max-w-xs"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("nutrition.meals.day")}>
          {mealDayChoices(localDay()).map((choice) => (
            <Button key={choice.offset} variant="secondary" onClick={() => setDayText(choice.day)} aria-pressed={day === choice.day}>
              {t(`nutrition.meals.dayChoices.${choice.offset}`)}
            </Button>
          ))}
        </div>
      </div>

      {food ? (
        <>
          <AmountFields food={food} amount={amount} showErrors={submitted} />
          {amount.entry ? <Preview n={storedValues ?? entryNutrients(amount.entry)} grams={amount.unit === "g" ? null : sameAmount ? meal.grams : amount.entry.grams} /> : null}
        </>
      ) : recipe ? (
        <>
          <Field
            label={t("nutrition.add.servings")}
            inputMode="decimal"
            numeric
            value={servingsText}
            onChange={(e) => setServingsText(e.target.value)}
            error={submitted ? errorText(servings, 0.1, 50) : undefined}
            className="max-w-xs"
          />
          {recipePreview ? <Preview n={storedValues ?? recipePreview} /> : null}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field
            label={t("nutrition.add.name")}
            value={manual.name}
            onChange={(e) => setManual({ ...manual, name: e.target.value })}
            error={submitted && !manual.name.trim() ? t("nutrition.errors.required") : undefined}
            className="col-span-2 sm:col-span-4"
          />
          <Field label={t("nutrition.add.kcal")} inputMode="decimal" numeric value={manual.kcal} onChange={(e) => setManual({ ...manual, kcal: e.target.value })} error={submitted ? errorText(checks.kcal, 0, 10000) : undefined} />
          <Field label={t("nutrition.add.protein")} inputMode="decimal" numeric value={manual.protein} onChange={(e) => setManual({ ...manual, protein: e.target.value })} error={submitted ? errorText(checks.protein, 0, 1000) : undefined} />
          <Field label={t("nutrition.add.carbs")} inputMode="decimal" numeric value={manual.carbs} onChange={(e) => setManual({ ...manual, carbs: e.target.value })} error={submitted ? errorText(checks.carbs, 0, 1000) : undefined} />
          <Field label={t("nutrition.add.fat")} inputMode="decimal" numeric value={manual.fat} onChange={(e) => setManual({ ...manual, fat: e.target.value })} error={submitted ? errorText(checks.fat, 0, 1000) : undefined} />
        </div>
      )}

      <SaveError show={save.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={save.busy}>{t("nutrition.meals.save")}</Button>
        <Button variant="secondary" onClick={cancel}>
          {t("nutrition.cancel")}
        </Button>
      </div>
    </form>
      <ConfirmDialog
        open={confirmingDiscard}
        message={t("nutrition.meals.discardConfirm")}
        confirmLabel={t("nutrition.meals.discardAction")}
        onCancel={() => setConfirmingDiscard(false)}
        onConfirm={onDone}
      />
    </>
  );
}
