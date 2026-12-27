"use client";

// Wspólne części formularzy wpisu (dodawanie i edycja): ilość w g / porcjach / sztukach, podgląd wartości, błędy.

import { useState } from "react";
import { type AmountUnit, type Nutrients, amountUnits } from "@wydolni/core/meals";
import type { Food } from "@wydolni/data/nutrition";
import { foodEntry } from "@wydolni/data/nutrition-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { Field } from "@/components/ui/Field";
import { PortionSlider } from "@/components/ui/PortionSlider";
import { checkNumber, fmt, servingsField, toField, type NumberCheck } from "./format";
import { Select } from "./ui";

export const errorText = (check: NumberCheck, min: number, max: number) =>
  check.error === "range"
    ? t("nutrition.errors.range", { min, max })
    : check.error === "required"
      ? t("nutrition.errors.required")
      : check.error === "number"
        ? t("nutrition.errors.number")
        : undefined;

/** Zakres ilości zależnie od jednostki. */
const LIMITS: Record<AmountUnit, { min: number; max: number }> = {
  g: { min: 1, max: 5000 },
  serving: { min: 0.1, max: 50 },
  piece: { min: 0.1, max: 100 },
};

/** Stan pola ilości dla produktu (domyślnie sztuka > porcja > 100 g) i wartości wpisu z @wydolni/data. */
export function useAmount(food: Food | null, initial?: { amount: number; unit: AmountUnit }) {
  const units = food ? amountUnits({ servingG: food.serving_g, pieceG: food.piece_g }) : (["g"] as AmountUnit[]);
  const defaultUnit: AmountUnit = units.includes("piece") ? "piece" : units.includes("serving") ? "serving" : "g";
  const [unitState, setUnit] = useState<AmountUnit | null>(initial?.unit ?? null);
  const [text, setText] = useState<string | null>(initial ? (initial.unit === "g" ? toField(initial.amount) : servingsField(initial.amount)) : null);
  const unit = unitState && units.includes(unitState) ? unitState : defaultUnit;
  const amountText = text ?? (unit === "g" ? "100" : "1");
  const limits = LIMITS[unit];
  const check = checkNumber(amountText, limits.min, limits.max, true);
  const entry = food && check.value !== null ? foodEntry(food, check.value, unit) : null;
  return {
    units,
    unit,
    amountText,
    check,
    limits,
    entry,
    setUnit: (u: AmountUnit) => {
      setUnit(u);
      setText(u === "g" ? "100" : "1");
    },
    setAmountText: setText,
    reset: () => {
      setUnit(null);
      setText(null);
    },
  };
}

export type AmountState = ReturnType<typeof useAmount>;

/** Pole ilości + wybór jednostki (gdy produkt zna porcję albo sztukę). */
export function AmountFields({ food, amount, showErrors }: { food: Food; amount: AmountState; showErrors: boolean }) {
  const sizes: Record<AmountUnit, number | null> = { g: null, serving: food.serving_g, piece: food.piece_g };
  const grams = amount.check.value ?? 100;
  return (
    <div className="flex max-w-md flex-col gap-3">
    <div className="grid grid-cols-2 gap-3">
      <Field
        label={t("nutrition.add.amount")}
        inputMode="decimal"
        numeric
        value={amount.amountText}
        onChange={(e) => amount.setAmountText(e.target.value)}
        error={showErrors ? errorText(amount.check, amount.limits.min, amount.limits.max) : undefined}
      />
      {amount.units.length > 1 ? (
        <Select label={t("nutrition.add.unit")} value={amount.unit} onChange={(e) => amount.setUnit(e.target.value as AmountUnit)}>
          {amount.units.map((u) => (
            <option key={u} value={u}>
              {t(`nutrition.add.units.${u}`, { grams: fmt(sizes[u] ?? 0) })}
            </option>
          ))}
        </Select>
      ) : (
        <div className="flex flex-col justify-end pb-3 text-md text-muted">{t("nutrition.add.units.g")}</div>
      )}
    </div>
    {amount.unit === "g" ? (
      <PortionSlider
        label={t("nutrition.add.portionSlider")}
        decreaseLabel={t("nutrition.add.portionLess")}
        increaseLabel={t("nutrition.add.portionMore")}
        value={grams}
        min={10}
        max={Math.max(1000, Math.ceil(grams))}
        onChange={(g) => amount.setAmountText(toField(g))}
      />
    ) : null}
    </div>
  );
}

/** Podgląd wartości wpisu (kcal i makro). */
export function Preview({ n, grams }: { n: Nutrients; grams?: number | null }) {
  return (
    <p className="font-numeric text-md text-ink" aria-live="polite">
      {[
        grams ? t("nutrition.grams", { value: fmt(grams) }) : null,
        t("nutrition.kcal", { value: fmt(n.kcal, 0) }),
        t("nutrition.macroLine", { protein: fmt(n.proteinG), carbs: fmt(n.carbsG), fat: fmt(n.fatG) }),
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
}

/** Wpis (kolumny posiłku) → Nutrients do podglądu. */
export const entryNutrients = (e: { kcal: number; protein_g?: number | null; carbs_g?: number | null; fat_g?: number | null }): Nutrients => ({
  kcal: e.kcal,
  proteinG: e.protein_g ?? 0,
  carbsG: e.carbs_g ?? 0,
  fatG: e.fat_g ?? 0,
});
