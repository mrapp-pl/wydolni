// Step 2 of adding a meal on the phone: confirm the picked product (unit, amount, preview, save).
// Presentational only; AddMeal owns the state and the save.

import { View } from "react-native";
import { amountUnits, type AmountUnit } from "@wydolni/core/meals";
import type { OffFood } from "@wydolni/core/off";
import { portionHelpers } from "@wydolni/core/portion-helpers";
import type { Food } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { BigNumber } from "@/components/ui/BigNumber";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useFieldChain } from "@/components/ui/keyboard";
import { PortionStepper } from "@/components/ui/PortionStepper";
import { OffAttribution } from "./BarcodeScanner";
import { Chips, Note, fmt } from "./parts";

export type PickedItem = { kind: "food"; food: Food } | { kind: "off"; food: OffFood };

export function foodLabel(f: { name: string; brand: string | null }): string {
  return f.brand ? `${f.name} (${f.brand})` : f.name;
}

export interface PickedFoodStepProps {
  picked: PickedItem;
  unit: AmountUnit;
  amount: string;
  /** Parsed amount (null = empty, NaN = invalid). */
  parsedAmount: number | null;
  entry: { grams?: number | null; kcal: number } | null;
  offPreview: { kcal: number } | null;
  usualRange: { low: number; high: number } | undefined;
  /** One-tap usual amounts in grams (empty without history). */
  usualChips: number[];
  onUsualChip: (grams: number) => void;
  sizes: Record<AmountUnit, number | null>;
  amountError: string | undefined;
  saving: boolean;
  onUnit: (u: AmountUnit) => void;
  onAmount: (value: string) => void;
  onSubmit: () => void;
  onChange: () => void;
}

export function PickedFoodStep(p: PickedFoodStepProps) {
  // One amount field: Return is "Done" and saves (or shows the validation).
  const chain = useFieldChain(1, p.onSubmit);
  const { picked, unit, parsedAmount: a } = p;
  // Result before inputs: the number the runner cares about stays in view above the fields.
  const result = p.entry
    ? { kcal: p.entry.kcal, grams: p.entry.grams ?? 0 }
    : p.offPreview
      ? { kcal: p.offPreview.kcal, grams: null }
      : null;
  return (
  <View style={{ gap: space.sm }}>
      <AppText variant="caption" tone="muted">
        {t("nutrition.off.picked")}
      </AppText>
      <AppText variant="label">{foodLabel(picked.food)}</AppText>
      {result ? (
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={t("nutrition.kcal", { value: fmt(result.kcal, 0) })}>
          <BigNumber value={fmt(result.kcal, 0)} unit={t("nutrition.kcalUnit")} />
          {result.grams !== null ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.grams", { value: fmt(result.grams) })}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <AppText variant="caption" tone="muted">
        {t("nutrition.off.per100", { kcal: fmt(picked.kind === "food" ? picked.food.kcal_per_100g : picked.food.kcal, 0) })}
      </AppText>
      {picked.kind === "off" ? <OffAttribution code={picked.food.code} /> : picked.food.off_code ? <OffAttribution code={picked.food.off_code} /> : null}
      {picked.kind === "food" && amountUnits({ servingG: picked.food.serving_g, pieceG: picked.food.piece_g }).length > 1 ? (
        <Chips
          label={t("nutrition.add.unit")}
          options={amountUnits({ servingG: picked.food.serving_g, pieceG: picked.food.piece_g }).map((u) => ({
            value: u,
            label: t(`nutrition.add.units.${u}`, { grams: fmt(p.sizes[u] ?? 0) }),
          }))}
          value={unit}
          onChange={p.onUnit}
        />
      ) : null}
      {picked.kind === "off" || unit === "g" ? (
        <PortionStepper
          label={t("nutrition.add.portionSlider")}
          decreaseLabel={t("nutrition.add.portionLess")}
          increaseLabel={t("nutrition.add.portionMore")}
          value={a !== null && !Number.isNaN(a) ? a : 100}
          max={5000}
          onChange={(g) => p.onAmount(String(g))}
        />
      ) : null}
      <Field
        label={picked.kind === "food" && unit !== "g" ? t("nutrition.add.amount") : t("nutrition.add.grams")}
        keyboardType="decimal-pad"
        numeric
        value={p.amount}
        onChangeText={p.onAmount}
        error={p.amountError}
        {...chain(0)}
      />
      {p.usualChips.length > 0 ? (
        <View style={{ gap: space.xs }} accessibilityRole="toolbar" accessibilityLabel={t("nutrition.add.usualChipsLabel")}>
          <AppText variant="caption">{t("nutrition.add.usualChipsLabel")}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {p.usualChips.map((g) => (
              <Button key={g} label={t("nutrition.add.usualChip", { grams: g })} variant="secondary" onPress={() => p.onUsualChip(g)} />
            ))}
          </View>
        </View>
      ) : null}
      {picked.kind === "food" && unit === "g" ? (
        <View style={{ gap: space.xs }} accessibilityRole="toolbar" accessibilityLabel={t("nutrition.add.helpersLabel")}>
          <AppText variant="caption">{t("nutrition.add.helpersLabel")}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {portionHelpers({}).flatMap((h) => (h.kind === "piece" || h.kind === "serving" ? [] : [{ ...h, kind: h.kind }])).map((h) => (
              <Button
                key={h.kind}
                label={t(`nutrition.add.helper.${h.kind}`, { grams: h.grams })}
                variant="secondary"
                onPress={() => p.onUsualChip(h.grams)}
              />
            ))}
          </View>
        </View>
      ) : null}
      {p.usualChips.length === 0 && p.usualRange && p.usualRange.low < p.usualRange.high ? <Note text={t("nutrition.add.usualPortion", { low: p.usualRange.low, high: p.usualRange.high })} /> : null}
      <Button label={picked.kind === "off" ? t("nutrition.off.addMeal") : t("nutrition.add.submit")} onPress={p.onSubmit} disabled={p.saving} />
      <Button label={t("nutrition.off.change")} variant="ghost" onPress={p.onChange} />
  </View>
  );
}
