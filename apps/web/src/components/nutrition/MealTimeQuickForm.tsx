"use client";

import { useState, type FormEvent } from "react";
import { mealTimeInputOf, mealTimeToIso } from "@wydolni/core/eating-window";
import { mealToItem, type Meal } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { Notice } from "@/components/ui/Notice";
import { useSave } from "@/components/ui/useSave";
import type { Repos } from "./model";

type Props = { meal: Meal; repos: Repos; onSaved: (time: string) => void; onCancel: () => void };

/**
 * Inline "Godzina" for a meal without a time (timeline view, #2216). Only `eaten_at` changes, the rest is the meal's own
 * snapshot. Empty is an error here: the user opened the field to add a time. Escape and Cancel close without saving.
 */
export function MealTimeQuickForm({ meal, repos, onSaved, onCancel }: Props) {
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const { busy, error: failed, run } = useSave();
  const eatenAt = mealTimeToIso(meal.day, text);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    if (eatenAt === null) return;
    await run(async () => {
      await repos.nutrition.updateMeal(meal.id, { ...mealToItem(meal), day: meal.day, meal_type: meal.meal_type, eaten_at: eatenAt });
      onSaved(mealTimeInputOf(meal.day, eatenAt));
    });
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        onCancel();
      }}
      noValidate
      aria-label={t("nutrition.meals.timeline.addTimeFor", { name: meal.name })}
      className="flex flex-col gap-2"
    >
      <Field
        label={t("nutrition.meals.timeline.timeFor", { name: meal.name })}
        type="time"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={submitted && eatenAt === null ? t("nutrition.add.mealTimeInvalid") : undefined}
        className="max-w-xs"
      />
      {failed ? <Notice tone="bad">{t("common.saveError")}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={busy}>
          {t("nutrition.meals.timeline.saveTime")}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t("nutrition.cancel")}
        </Button>
      </div>
    </form>
  );
}
