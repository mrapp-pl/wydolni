"use client";

import { useState } from "react";
import type { OffFood } from "@wydolni/core/off";
import { PLATE_SHARES, PLATE_SHARE_WEIGHT, splitPlate, type PlateShare } from "@wydolni/core/plate-split";
import type { Food, MealType } from "@wydolni/data/nutrition";
import { foodEntry, offToFoodInput } from "@wydolni/data/nutrition-day";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { checkNumber, fmt } from "./format";
import { FoodPicker } from "./FoodPicker";
import type { DayData, Repos } from "./model";
import { foodLabel } from "./model";
import { Select } from "./ui";

type Props = {
  data: DayData;
  repos: Repos;
  mealType: MealType;
  /** Eating time from the form's "Godzina" field, read at the moment of saving. */
  eatenAt: () => string | null;
  onSaved: () => void;
};
type Item = { key: string; kind: "food"; food: Food; share: PlateShare } | { key: string; kind: "off"; food: OffFood; share: PlateShare };

export const PLATE_MAX_ITEMS = 4;

/**
 * "Whole plate" logging without AI: the user picks 2–4 foods, weighs the plate once and says roughly how much of each
 * there is (less / usual / more). `splitPlate` from `@wydolni/core` turns that into whole grams; each can be corrected.
 * Nothing is saved until the user confirms. Not a nested form: buttons are `type="button"`.
 */
export function PlateMealPanel({ data, repos, mealType, eatenAt, onSaved }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [plateText, setPlateText] = useState("");
  const [tareText, setTareText] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const total = checkNumber(plateText, 1, 5000, true).value;
  const tare = tareText.trim() === "" ? 0 : (checkNumber(tareText, 0, 5000, true).value ?? null);
  const split =
    items.length >= 2 && total !== null && tare !== null
      ? splitPlate(
          total,
          items.map((i) => ({ foodId: i.key, proportion: PLATE_SHARE_WEIGHT[i.share] })),
          { tareGrams: tare },
        )
      : null;
  const valid = split !== null && !split.warning;
  const showInvalid = items.length >= 2 && plateText.trim() !== "" && !valid;

  const rows = items.map((item, idx) => {
    const typed = edits[item.key];
    const check = typed === undefined ? null : checkNumber(typed, 1, 5000, true);
    const computed = valid ? (split.items[idx]?.grams ?? 0) : null;
    const grams = check && !check.error && check.value !== null ? check.value : check?.error ? null : computed;
    return { item, check, computed, grams };
  });
  const canConfirm = valid && !busy && rows.every((r) => r.grams !== null && r.grams > 0);

  function add(next: Item) {
    if (items.length >= PLATE_MAX_ITEMS) return;
    setItems((cur) => [...cur, next]);
    setEdits({});
    setStatus(null);
  }
  const nextKey = () => `${items.length}-${Date.now()}`;

  async function confirm() {
    if (!canConfirm) return;
    setBusy(true);
    setFailed(false);
    const eaten_at = eatenAt();
    try {
      let count = 0;
      for (const { item, grams } of rows) {
        if (grams === null) continue;
        const food = item.kind === "food" ? item.food : await repos.nutrition.addFood(offToFoodInput(item.food));
        const entry = foodEntry(food, grams, "g");
        if (!entry) continue;
        await repos.nutrition.addMeal({ day: data.day, meal_type: mealType, eaten_at, name: food.name, ...entry });
        count += 1;
      }
      setStatus(tp("nutrition.add.plateMode.added", count));
      setItems([]);
      setPlateText("");
      setTareText("");
      setEdits({});
      onSaved();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t("nutrition.add.plateMode.hint")}</p>
      {items.length > 0 ? (
        <ul aria-label={t("nutrition.add.plateMode.pickTitle")} className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.key} className="flex flex-wrap items-end justify-between gap-2 rounded-control border border-line p-3">
              <span className="min-w-0 text-md font-semibold text-ink">{foodLabel(item.food)}</span>
              <div className="flex flex-wrap items-end gap-2">
                <Select
                  label={t("nutrition.add.plateMode.share", { name: item.food.name })}
                  value={item.share}
                  onChange={(e) => {
                    const share = e.target.value as PlateShare;
                    setItems((cur) => cur.map((x) => (x.key === item.key ? { ...x, share } : x)));
                    setEdits({});
                  }}
                >
                  {PLATE_SHARES.map((s) => (
                    <option key={s} value={s}>
                      {t(`nutrition.add.plateMode.shares.${s}`)}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={t("nutrition.add.plateMode.remove", { name: item.food.name })}
                  onClick={() => {
                    setItems((cur) => cur.filter((x) => x.key !== item.key));
                    setEdits({});
                  }}
                >
                  ×
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {items.length < PLATE_MAX_ITEMS ? (
        <FoodPicker
          data={data}
          repos={repos}
          mealType={mealType}
          onPickFood={(food) => add({ key: nextKey(), kind: "food", food, share: "normal" })}
          onPickOff={(food) => add({ key: nextKey(), kind: "off", food, share: "normal" })}
          onFavoriteChanged={onSaved}
        />
      ) : (
        <p className="text-sm text-muted">{t("nutrition.add.plateMode.full", { max: PLATE_MAX_ITEMS })}</p>
      )}
      {items.length === 1 ? <p className="text-sm text-muted">{t("nutrition.add.plateMode.needTwo")}</p> : null}

      {items.length >= 2 ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start gap-3">
            <Field
              label={t("nutrition.add.plateMode.plate")}
              inputMode="decimal"
              numeric
              value={plateText}
              onChange={(e) => {
                setPlateText(e.target.value);
                setEdits({});
              }}
              className="max-w-xs"
            />
            <Field
              label={t("nutrition.add.plateMode.tare")}
              inputMode="decimal"
              numeric
              value={tareText}
              onChange={(e) => {
                setTareText(e.target.value);
                setEdits({});
              }}
              className="max-w-xs"
            />
          </div>
          {showInvalid ? <p role="alert" className="text-sm text-bad">{t("nutrition.add.plateMode.invalid")}</p> : null}

          {valid ? (
            <section aria-label={t("nutrition.add.plateMode.resultTitle")} className="flex flex-col gap-3">
              {rows.map(({ item, check, computed }) => (
                <Field
                  key={item.key}
                  label={t("nutrition.add.plateMode.gramsLabel", { name: item.food.name })}
                  inputMode="decimal"
                  numeric
                  value={edits[item.key] ?? fmt(computed ?? 0, 0)}
                  onChange={(e) => setEdits((prev) => ({ ...prev, [item.key]: e.target.value }))}
                  error={check?.error ? t("nutrition.errors.range", { min: 1, max: 5000 }) : undefined}
                  className="max-w-xs"
                />
              ))}
              <div>
                <Button type="button" onClick={() => void confirm()} disabled={!canConfirm}>
                  {t("nutrition.add.plateMode.confirm")}
                </Button>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      <p role="status" className={status ? "text-sm text-muted" : "sr-only"}>
        {status}
      </p>
      {failed ? <Notice tone="bad">{t("nutrition.add.plateMode.saveFailed")}</Notice> : null}
    </div>
  );
}
