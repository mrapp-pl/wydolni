// Own product from a package label, opened from the scanner when a code is unknown (#2163). Prefilled with the
// scanned code; values per 100 g or per portion (converted in @wydolni/core/own-food). Saving picks it for the meal.
import { useState } from "react";
import { View } from "react-native";
import { OWN_FOOD_RANGES, ownFoodFromLabel, type LabelBasis, type LabelField, type LabelResult, type OwnFoodError } from "@wydolni/core/own-food";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Chips, Note } from "./parts";

type Values = Extract<LabelResult, { ok: true }>["values"];

function errorText(field: LabelField, error: OwnFoodError | undefined): string | undefined {
  if (!error) return undefined;
  if (error === "required") return t("nutrition.errors.required");
  if (error === "number" || field === "name" || field === "barcode") return t("nutrition.errors.number");
  const range = field === "portion" ? OWN_FOOD_RANGES.serving : OWN_FOOD_RANGES[field];
  return t("nutrition.errors.range", { min: range.min, max: range.max });
}

export function LabelFoodForm({ code, onSave, onCancel }: { code: string; onSave: (values: Values) => Promise<void>; onCancel: () => void }) {
  const [form, setForm] = useState({ name: "", brand: "", kcal: "", protein: "", carbs: "", fat: "", portion: "" });
  const [basis, setBasis] = useState<LabelBasis>("100g");
  const [errors, setErrors] = useState<Partial<Record<LabelField, OwnFoodError>>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const set = (key: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [key]: v }));

  async function save() {
    if (busy) return;
    const r = ownFoodFromLabel({ ...form, basis, barcode: code });
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await onSave(r.values);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const num = (key: "kcal" | "protein" | "carbs" | "fat", label: string, optional = true) => (
    <Field label={label} value={form[key]} onChangeText={set(key)} keyboardType="decimal-pad" numeric marker={optional ? "optional" : undefined} error={errorText(key, errors[key])} />
  );
  const unit = basis === "100g" ? t("nutrition.barcode.per100") : t("nutrition.barcode.perPortion");

  return (
    <View style={{ gap: space.md }}>
      <AppText variant="label">{t("nutrition.barcode.labelTitle")}</AppText>
      <AppText variant="caption" tone="muted">{t("nutrition.barcode.code", { code })}</AppText>
      <Field label={t("nutrition.foods.name")} value={form.name} onChangeText={set("name")} error={errorText("name", errors.name)} />
      <Field label={t("nutrition.foods.brand")} value={form.brand} onChangeText={set("brand")} marker="optional" />
      <Chips
        label={t("nutrition.barcode.basis")}
        options={[{ value: "100g", label: t("nutrition.barcode.per100") }, { value: "portion", label: t("nutrition.barcode.perPortion") }]}
        value={basis}
        onChange={setBasis}
      />
      {basis === "portion" ? (
        <Field label={t("nutrition.barcode.portion")} value={form.portion} onChangeText={set("portion")} keyboardType="decimal-pad" numeric error={errorText("portion", errors.portion)} />
      ) : null}
      {num("kcal", `kcal (${unit})`, false)}
      {num("protein", `${t("nutrition.macros.protein")} (${unit})`)}
      {num("carbs", `${t("nutrition.macros.carbs")} (${unit})`)}
      {num("fat", `${t("nutrition.macros.fat")} (${unit})`)}
      {errors.barcode ? <Note text={t("nutrition.errors.number")} tone="bad" /> : null}
      {failed ? <Note text={t("common.saveError")} tone="bad" /> : null}
      <Button label={t("nutrition.barcode.saveAndPick")} onPress={() => void save()} disabled={busy} />
      <Button label={t("nutrition.foods.mobile.cancel")} variant="ghost" onPress={onCancel} />
    </View>
  );
}
