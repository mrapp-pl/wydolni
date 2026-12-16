"use client";

import { type FormEvent, type KeyboardEvent, useState } from "react";
import { mealTimeToIso } from "@wydolni/core/meal-time";
import { mealToItem, type Meal } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import type { Repos } from "./model";

type Props = {
  meal: Meal;
  repos: Repos;
  /** Called after the time is stored, with the "HH:MM" that was saved. */
  onSaved: (time: string) => void;
  onCancel: () => void;
};

/**
 * Inline "Godzina" for a meal without a time (#2216, timeline view): one field, Save and Cancel. Saving stores only
 * `eaten_at` (every other field is the meal's own snapshot, as in the edit form); Escape or Cancel closes without saving.
 */
export function MealTimeQuickForm({ meal, repos, onSaved, onCancel }: Props) {
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Empty is "no time" for the forms, but here the user opened the field to add one, so empty is an error too.
  const eatenAt = mealTimeToIso(meal.day, text);
  const invalid = eatenAt === undefined || eatenAt === null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (invalid || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await repos.nutrition.updateMeal(meal.id, { ...mealToItem(meal), day: meal.day, meal_type: meal.meal_type, eaten_at: eatenAt });
      onSaved(text.trim());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} onKeyDown={onKeyDown} noValidate aria-label={t("nutrition.meals.timeline.addTimeFor", { name: meal.name })} className="flex flex-col gap-2">
      <Field
        label={t("nutrition.meals.timeline.timeFor", { name: meal.name })}
        type="time"
        numeric
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={submitted && invalid ? t("nutrition.add.timeInvalid") : failed ? t("common.saveError") : undefined}
        className="max-w-xs"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {t("nutrition.meals.timeline.saveTime")}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}
