// "Moje produkty" na telefonie: dodawanie i usuwanie własnych produktów (wartości na 100 g).
// Walidacja i mapowanie formularza są w @wydolni/core/own-food (te same zakresy co w panelu).

import { useEffect, useRef, useState, type ComponentRef } from "react";
import { type TextInput, View } from "react-native";
import { OWN_FOOD_RANGES, ownFoodFromForm, type OwnFoodError, type OwnFoodField, type OwnFoodForm } from "@wydolni/core/own-food";
import type { Food, NutritionRepo } from "@wydolni/data/nutrition";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { focusFirstInvalid } from "@/lib/focus-first-invalid";
import { useAppTheme } from "@/theme";
import { CookedDish } from "./CookedDish";
import { Note, fmt } from "./parts";

/** Fields in screen order: after a failed save the first invalid one takes focus (#2244). */
const FIELD_ORDER: readonly OwnFoodField[] = ["name", "kcal", "protein", "carbs", "fat", "serving", "piece"];

const EMPTY: Required<OwnFoodForm> = { name: "", brand: "", kcal: "", protein: "", carbs: "", fat: "", serving: "", piece: "", gi: "" };

function errorText(field: OwnFoodField, error: OwnFoodError | undefined): string | undefined {
  if (!error) return undefined;
  if (error === "required") return t("nutrition.errors.required");
  if (error === "number" || field === "name") return t("nutrition.errors.number");
  const range = OWN_FOOD_RANGES[field];
  return t("nutrition.errors.range", { min: range.min, max: range.max });
}

export function MyFoods({ foods, repo, onChanged }: { foods: Food[]; repo: NutritionRepo; onChanged: () => void }) {
  const { c } = useAppTheme();
  const [form, setForm] = useState<Required<OwnFoodForm>>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<OwnFoodField, OwnFoodError>>>({});
  const [open, setOpen] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const set = (key: keyof OwnFoodForm) => (v: string) => setForm((f) => ({ ...f, [key]: v }));
  const inputs = useRef<Partial<Record<OwnFoodField, { current: ComponentRef<typeof TextInput> | null }>>>({});
  const focusAfterErrors = useRef(false);
  useEffect(() => {
    if (!focusAfterErrors.current) return;
    focusAfterErrors.current = false;
    focusFirstInvalid(FIELD_ORDER, errors, inputs.current);
  }, [errors]);

  async function save() {
    if (busy) return;
    const r = ownFoodFromForm(form);
    if (!r.ok) {
      focusAfterErrors.current = true;
      setErrors(r.errors);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const saved = await repo.addFood(r.values);
      setStatus(t("nutrition.foods.mobile.saved", { name: saved.name }));
      setForm(EMPTY);
      setErrors({});
      setOpen(false);
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function remove(food: Food) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await repo.removeFood(food.id);
      setStatus(t("nutrition.foods.mobile.removed", { name: food.name }));
      setConfirming(null);
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const field = (key: OwnFoodField, label: string, extra: { numeric?: boolean; optional?: boolean } = {}) => (
    <Field
      label={label}
      value={form[key]}
      onChangeText={set(key)}
      keyboardType={extra.numeric ? "decimal-pad" : "default"}
      numeric={extra.numeric}
      marker={extra.optional ? "optional" : undefined}
      error={errorText(key, errors[key])}
      inputRef={(el) => {
        (inputs.current[key] ??= { current: null }).current = el;
      }}
    />
  );

  return (
    <View style={{ gap: space.md }}>
      <AppText variant="caption" tone="muted">
        {t("nutrition.foods.mobile.hint")}
      </AppText>

      {open ? (
        <View style={{ gap: space.md }}>
          {field("name", t("nutrition.foods.name"))}
          <Field label={t("nutrition.foods.brand")} value={form.brand} onChangeText={set("brand")} marker="optional" />
          {field("kcal", t("nutrition.foods.kcal"), { numeric: true })}
          {field("protein", t("nutrition.foods.protein"), { numeric: true, optional: true })}
          {field("carbs", t("nutrition.foods.carbs"), { numeric: true, optional: true })}
          {field("fat", t("nutrition.foods.fat"), { numeric: true, optional: true })}
          {field("serving", t("nutrition.foods.servingG"), { numeric: true, optional: true })}
          {field("piece", t("nutrition.foods.pieceG"), { numeric: true, optional: true })}
          <AppText variant="caption" tone="muted">
            {t("nutrition.foods.portionHint")}
          </AppText>
          <Button label={t("nutrition.foods.save")} onPress={() => void save()} disabled={busy} />
          <Button
            label={t("nutrition.foods.mobile.cancel")}
            variant="ghost"
            onPress={() => {
              setOpen(false);
              setErrors({});
            }}
          />
        </View>
      ) : cooking ? (
        <CookedDish
          foods={foods}
          repo={repo}
          onCancel={() => setCooking(false)}
          onSaved={(name) => {
            setCooking(false);
            setStatus(t("nutrition.cooked.saved", { name }));
            onChanged();
          }}
        />
      ) : (
        <>
          <Button label={t("nutrition.foods.mobile.add")} variant="secondary" onPress={() => setOpen(true)} />
          {foods.length > 0 ? <Button label={t("nutrition.cooked.add")} variant="secondary" onPress={() => setCooking(true)} /> : null}
        </>
      )}

      {failed ? <Note text={t("common.saveError")} tone="bad" /> : null}
      {status ? (
        <AppText tone="ok" accessibilityLiveRegion="polite">
          {`✓ ${status}`}
        </AppText>
      ) : null}

      <View>
        {foods.length === 0 ? (
          <AppText tone="muted">{t("nutrition.foods.empty")}</AppText>
        ) : (
          foods.map((f) => (
            <View key={f.id} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, borderTopWidth: borderWidth.hairline, borderTopColor: c.line, paddingVertical: space.xs }}>
              <View style={{ flex: 1 }}>
                <AppText numberOfLines={2}>{f.brand ? `${f.name} (${f.brand})` : f.name}</AppText>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.off.per100", { kcal: fmt(f.kcal_per_100g, 0) })}
                </AppText>
              </View>
              {confirming === f.id ? (
                <>
                  <Button label={t("nutrition.foods.mobile.confirmRemove")} variant="danger" accessibilityLabel={t("nutrition.foods.mobile.removeItem", { name: f.name })} onPress={() => void remove(f)} disabled={busy} />
                  <Button label={t("nutrition.foods.mobile.cancel")} variant="ghost" onPress={() => setConfirming(null)} />
                </>
              ) : (
                <Button label={t("nutrition.foods.mobile.remove")} variant="ghost" accessibilityLabel={t("nutrition.foods.mobile.removeItem", { name: f.name })} onPress={() => setConfirming(f.id)} />
              )}
            </View>
          ))
        )}
      </View>
    </View>
  );
}
