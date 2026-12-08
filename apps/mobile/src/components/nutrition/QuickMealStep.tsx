// "Quick kcal" source of the phone add-meal screen: kcal, macros and an optional name. Presentational only.

import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useFieldChain } from "@/components/ui/keyboard";

export interface QuickValues {
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  name: string;
}

export const EMPTY_QUICK: QuickValues = { kcal: "", protein: "", carbs: "", fat: "", name: "" };

export function QuickMealStep({
  quick,
  errors,
  saving,
  onChange,
  onSubmit,
}: {
  quick: QuickValues;
  errors: Partial<Record<"kcal" | "protein" | "carbs" | "fat", string>>;
  saving: boolean;
  onChange: (next: QuickValues) => void;
  onSubmit: () => void;
}) {
  // Android Return: kcal > protein > carbs > fat > name; Return on the name saves (or shows the validation).
  const chain = useFieldChain(5, onSubmit);
  return (
    <>
      <AppText variant="caption" tone="muted">
        {t("nutrition.add.quickHint")}
      </AppText>
      <Field label={t("nutrition.add.kcal")} keyboardType="decimal-pad" numeric value={quick.kcal} onChangeText={(v) => onChange({ ...quick, kcal: v })} error={errors.kcal} {...chain(0)} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexBasis: 88 }}>
          <Field label={t("nutrition.macros.protein")} keyboardType="decimal-pad" numeric value={quick.protein} onChangeText={(v) => onChange({ ...quick, protein: v })} error={errors.protein} {...chain(1)} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 88 }}>
          <Field label={t("nutrition.macros.carbs")} keyboardType="decimal-pad" numeric value={quick.carbs} onChangeText={(v) => onChange({ ...quick, carbs: v })} error={errors.carbs} {...chain(2)} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 88 }}>
          <Field label={t("nutrition.macros.fat")} keyboardType="decimal-pad" numeric value={quick.fat} onChangeText={(v) => onChange({ ...quick, fat: v })} error={errors.fat} {...chain(3)} />
        </View>
      </View>
      <Field label={t("nutrition.add.quickName")} value={quick.name} onChangeText={(v) => onChange({ ...quick, name: v })} {...chain(4)} />
      <Button label={t("nutrition.add.submit")} onPress={onSubmit} disabled={saving} />
    </>
  );
}
