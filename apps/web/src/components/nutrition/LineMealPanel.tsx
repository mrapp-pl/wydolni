"use client";

import { useMemo, useState } from "react";
import { MEAL_LINE_MAX_CHARS, parseMealLine, type ParsedMealLine } from "@wydolni/core/meal-line";
import type { MealType } from "@wydolni/data/nutrition";
import { foodEntry, genericToFoodInput, mealLineFoods, resolveLineItem } from "@wydolni/data/nutrition-day";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { RangeValue } from "@/components/ui/RangeValue";
import { checkNumber, fmt, toField } from "./format";
import type { DayData, Repos } from "./model";

type Props = {
  data: DayData;
  repos: Repos;
  mealType: MealType;
  /** Eating time from the form's "Godzina" field, read at the moment of saving. */
  eatenAt: () => string | null;
  onSaved: () => void;
};

/**
 * "Type one line" meal logging: a deterministic parser from `@wydolni/core` (no AI, no network) proposes items with
 * editable grams; nothing is saved until the user confirms. Portion-based amounts show a kcal range, typed weights a number.
 * Not a nested form (it lives inside the add-meal form): Enter in the field parses, buttons are `type="button"`.
 */
export function LineMealPanel({ data, repos, mealType, eatenAt, onSaved }: Props) {
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<ParsedMealLine | null>(null);
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const foods = useMemo(() => mealLineFoods(data.foods), [data.foods]);

  function run() {
    const result = parseMealLine(text, foods);
    setParsed(result);
    setEdits({});
    setFailed(false);
    setStatus(result.items.length === 0 ? t("nutrition.add.line.empty") : tp("nutrition.add.line.announce", result.items.length));
  }

  const rows = (parsed?.items ?? []).map((item, i) => {
    const typed = edits[i];
    const check = typed === undefined ? null : checkNumber(typed, 1, 5000, true);
    const override = check && check.value !== null && !check.error ? check.value : null;
    // An unparsable or out-of-range edit blocks that row until it is fixed (never falls back silently to the estimate).
    const resolved = check?.error ? null : resolveLineItem(item, data.foods, override);
    return { item, i, check, resolved };
  });
  const loggable = rows.filter((r) => r.resolved !== null);

  async function confirm() {
    if (busy || loggable.length === 0) return;
    setBusy(true);
    setFailed(false);
    const eaten_at = eatenAt();
    try {
      for (const { resolved } of loggable) {
        if (!resolved) continue;
        const food = resolved.own ?? (resolved.generic ? await repos.nutrition.findOrAddFood(genericToFoodInput(resolved.generic)) : null);
        if (!food) continue;
        const entry = foodEntry(food, resolved.grams, "g");
        if (!entry) continue;
        await repos.nutrition.addMeal({ day: data.day, meal_type: mealType, eaten_at, name: food.name, ...entry });
      }
      setStatus(tp("nutrition.add.line.added", loggable.length));
      setParsed(null);
      setText("");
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
      <Field
        label={t("nutrition.add.line.label")}
        hint={t("nutrition.add.line.hint")}
        value={text}
        maxLength={MEAL_LINE_MAX_CHARS}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          run();
        }}
        enterKeyHint="go"
      />
      <div>
        <Button type="button" variant="secondary" onClick={run} disabled={busy || text.trim() === ""}>
          {t("nutrition.add.line.parse")}
        </Button>
      </div>

      <p role="status" className={status ? "text-sm text-muted" : "sr-only"}>
        {status}
      </p>
      {failed ? <Notice tone="bad">{t("nutrition.add.line.saveFailed")}</Notice> : null}
      {parsed?.truncated ? <p className="text-sm text-muted">{t("nutrition.add.line.truncated")}</p> : null}

      {rows.length > 0 ? (
        <section aria-label={t("nutrition.add.line.matched")} className="flex flex-col gap-3">
          <ul className="flex flex-col gap-3">
            {rows.map(({ item, i, check, resolved }) => (
              <li key={i} className="flex flex-col gap-2 rounded-control border border-line p-3">
                <span className="text-md font-semibold text-ink">{item.food?.name ?? item.text}</span>
                {!item.food ? <span className="text-sm text-muted">{t("nutrition.add.line.noFood")}</span> : null}
                {item.food && item.confidence === "low" ? <span className="text-sm text-muted">{t("nutrition.add.line.lowConfidence")}</span> : null}
                {item.food ? (
                  <Field
                    label={t("nutrition.add.line.gramsLabel", { name: item.food.name })}
                    inputMode="decimal"
                    numeric
                    value={edits[i] ?? (item.grams === null ? "" : toField(item.grams))}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [i]: e.target.value }))}
                    error={check?.error ? t("nutrition.errors.range", { min: 1, max: 5000 }) : item.grams === null && !resolved ? t("nutrition.add.line.noAmount") : undefined}
                    className="max-w-xs"
                  />
                ) : null}
                {resolved ? (
                  resolved.kcalRange ? (
                    <RangeValue low={resolved.kcalRange.low} high={resolved.kcalRange.high} unit="kcal" size="tile" source={t("nutrition.add.line.estimate")} />
                  ) : (
                    <span className="font-numeric text-sm text-muted">{fmt(resolved.kcal, 0)} kcal</span>
                  )
                ) : null}
              </li>
            ))}
          </ul>
          <div>
            <Button type="button" onClick={() => void confirm()} disabled={busy || loggable.length === 0}>
              {tp("nutrition.add.line.confirm", loggable.length)}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
