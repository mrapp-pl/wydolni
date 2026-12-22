// "Dodaj godzinę" for a meal without a time (timeline view, #2216): one field, Save and Cancel. Only `eaten_at` changes,
// the rest is the meal's own snapshot. Empty is an error here: the user opened the field to add a time.

import { useRef, useState } from "react";
import { View } from "react-native";
import { mealTimeInputOf, mealTimeToIso } from "@wydolni/core/eating-window";
import { attempt } from "@wydolni/data/attempt";
import { mealToItem, type Meal, type NutritionRepo } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";

export function MealTimeQuick({ meal, repo, onSaved, onCancel }: { meal: Meal; repo: NutritionRepo; onSaved: (time: string) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState(false);
  const saving = useRef(false);
  const eatenAt = mealTimeToIso(meal.day, text);

  async function save() {
    setTried(true);
    if (eatenAt === null || saving.current) return;
    saving.current = true;
    const result = await attempt(() => repo.updateMeal(meal.id, { ...mealToItem(meal), day: meal.day, meal_type: meal.meal_type, eaten_at: eatenAt }));
    saving.current = false;
    setFailed(!result.ok);
    if (result.ok) onSaved(mealTimeInputOf(meal.day, eatenAt));
  }

  return (
    <View style={{ gap: space.sm, paddingBottom: space.sm }}>
      <Field
        label={t("nutrition.meals.timeline.timeFor", { name: meal.name })}
        placeholder={t("nutrition.add.mealTimePlaceholder")}
        value={text}
        onChangeText={setText}
        keyboardType="numbers-and-punctuation"
        autoCapitalize="none"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        error={tried && eatenAt === null ? t("nutrition.add.mealTimeInvalid") : undefined}
      />
      {failed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("nutrition.meals.timeline.saveTime")} variant="secondary" onPress={() => void save()} />
        <Button label={t("nutrition.cancel")} variant="ghost" onPress={onCancel} />
      </View>
    </View>
  );
}
