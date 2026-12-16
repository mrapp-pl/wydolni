// "Dodaj godzinę" for a meal without a time (#2216, timeline view on the phone): one field, Save and Cancel.
import { useState } from "react";
import { View } from "react-native";
import { mealTimeToIso } from "@wydolni/core/meal-time";
import { attempt } from "@wydolni/data/attempt";
import { mealToItem, type Meal, type NutritionRepo } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

const DIGITS_WITH_PUNCTUATION = "numbers-and-punctuation" as const;

/** Saving stores only `eaten_at` (the rest is the meal's own snapshot, as in the edit form); Cancel closes without saving. */
export function MealTimeQuick({ meal, repo, onSaved, onCancel }: { meal: Meal; repo: NutritionRepo; onSaved: (time: string) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // The user opened the field to add a time, so empty is an error here too (in the forms empty means "no time").
  const eatenAt = mealTimeToIso(meal.day, text);
  const invalid = eatenAt === undefined || eatenAt === null;

  async function save() {
    setTried(true);
    if (invalid || busy) return;
    setBusy(true);
    const result = await attempt(() => repo.updateMeal(meal.id, { ...mealToItem(meal), day: meal.day, meal_type: meal.meal_type, eaten_at: eatenAt }));
    setBusy(false);
    setFailed(!result.ok);
    if (result.ok) onSaved(text.trim());
  }

  return (
    <View style={{ gap: space.sm, paddingBottom: space.sm }}>
      <Field
        label={t("nutrition.meals.timeline.timeFor", { name: meal.name })}
        placeholder={t("nutrition.add.timePlaceholder")}
        value={text}
        onChangeText={setText}
        numeric
        keyboardType={DIGITS_WITH_PUNCTUATION}
        autoCorrect={false}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        error={tried && invalid ? t("nutrition.add.timeInvalid") : failed ? t("common.saveError") : undefined}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("nutrition.meals.timeline.saveTime")} disabled={busy} onPress={() => void save()} />
        <Button label={t("common.cancel")} variant="ghost" onPress={onCancel} />
      </View>
    </View>
  );
}
