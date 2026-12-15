// "Type one line" source of the phone add-meal screen: the deterministic parser from `@wydolni/core` (no AI, no network)
// proposes items with editable grams; nothing is saved until the user confirms. Portion-based amounts show a kcal range,
// typed or edited weights an exact number. Presentational plus local parse state; the save itself stays in AddMeal.

import { useMemo, useState } from "react";
import { View } from "react-native";
import { sumKnownAndRanges } from "@wydolni/core/progress";
import { MEAL_LINE_MAX_CHARS, parseMealLine, type ParsedMealLine } from "@wydolni/core/meal-line";
import type { Food } from "@wydolni/data/nutrition";
import { mealLineFoods, resolveLineItem, type ResolvedLineItem } from "@wydolni/data/nutrition-day";
import { radius, space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { useAppTheme } from "@/theme";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PortionStepper } from "@/components/ui/PortionStepper";
import { RangeValue } from "@/components/ui/RangeValue";
import { readNumber } from "./parts";

export function LineMealStep({
  foods,
  saving,
  failed,
  onConfirm,
}: {
  foods: readonly Food[];
  saving: boolean;
  failed: boolean;
  /** Resolves true once the items are saved (the step then clears itself); false keeps the values for a retry. */
  onConfirm: (items: ResolvedLineItem[]) => Promise<boolean>;
}) {
  const { c } = useAppTheme();
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<ParsedMealLine | null>(null);
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const lineFoods = useMemo(() => mealLineFoods(foods), [foods]);

  function run() {
    const result = parseMealLine(text, lineFoods);
    setParsed(result);
    setEdits({});
    setStatus(result.items.length === 0 ? t("nutrition.add.line.empty") : tp("nutrition.add.line.announce", result.items.length));
  }

  const rows = (parsed?.items ?? []).map((item, i) => {
    const typed = edits[i];
    const value = typed === undefined ? null : readNumber(typed, 1, 5000);
    const invalid = typed !== undefined && typed.trim() !== "" && Number.isNaN(value);
    // An unparsable or out-of-range edit blocks that row until it is fixed (never falls back silently to the estimate).
    const resolved = invalid ? null : resolveLineItem(item, foods, value === null || Number.isNaN(value) ? null : value);
    return { item, i, invalid, resolved };
  });
  const loggable = rows.flatMap((r) => (r.resolved ? [r.resolved] : []));
  const total = sumKnownAndRanges(loggable.map((r) => ({ value: r.kcal, range: r.kcalRange })));

  async function confirm() {
    if (saving || loggable.length === 0) return;
    if (await onConfirm(loggable)) {
      setStatus(null);
      setParsed(null);
      setText("");
      setEdits({});
    }
  }

  return (
    <>
      <Field
        label={t("nutrition.add.line.label")}
        hint={t("nutrition.add.line.hint")}
        value={text}
        maxLength={MEAL_LINE_MAX_CHARS}
        onChangeText={setText}
        returnKeyType="go"
        onSubmitEditing={run}
      />
      <Button label={t("nutrition.add.line.parse")} variant="secondary" onPress={run} disabled={saving || text.trim() === ""} />

      {status ? (
        <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
          {status}
        </AppText>
      ) : null}
      {failed ? (
        <AppText tone="bad" accessibilityLiveRegion="polite">
          {t("nutrition.add.line.saveFailed")}
        </AppText>
      ) : null}
      {parsed?.truncated ? (
        <AppText variant="caption" tone="muted">
          {t("nutrition.add.line.truncated")}
        </AppText>
      ) : null}

      {rows.map(({ item, i, invalid, resolved }) => (
        <View key={i} style={{ gap: space.sm, padding: space.md, borderRadius: radius.control, borderWidth: 1, borderColor: c.line }}>
          <AppText variant="title">{item.food?.name ?? item.text}</AppText>
          {!item.food ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.add.line.noFood")}
            </AppText>
          ) : null}
          {item.food && item.confidence === "low" ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.add.line.lowConfidence")}
            </AppText>
          ) : null}
          {item.food ? (
            <Field
              label={t("nutrition.add.line.gramsLabel", { name: item.food.name })}
              keyboardType="decimal-pad"
              numeric
              value={edits[i] ?? (item.grams === null ? "" : String(item.grams))}
              onChangeText={(v) => setEdits((prev) => ({ ...prev, [i]: v }))}
              error={invalid ? t("nutrition.errors.range", { min: 1, max: 5000 }) : item.grams === null && !resolved ? t("nutrition.add.line.noAmount") : undefined}
            />
          ) : null}
          {item.food && (item.grams !== null || edits[i] !== undefined) ? (
            <PortionStepper
              label={t("nutrition.add.line.gramsLabel", { name: item.food.name })}
              decreaseLabel={t("nutrition.add.portionLess")}
              increaseLabel={t("nutrition.add.portionMore")}
              value={(() => {
                const typed = edits[i] === undefined ? null : readNumber(edits[i], 1, 5000);
                return typed !== null && !Number.isNaN(typed) ? typed : (item.grams ?? 100);
              })()}
              min={10}
              max={5000}
              onChange={(g) => setEdits((prev) => ({ ...prev, [i]: String(g) }))}
            />
          ) : null}
          {resolved ? (
            resolved.kcalRange ? (
              <RangeValue low={resolved.kcalRange.low} high={resolved.kcalRange.high} unit="kcal" size="tile" source={t("nutrition.add.line.estimate")} />
            ) : (
              <AppText variant="caption" tone="muted">{`${Math.round(resolved.kcal)} kcal`}</AppText>
            )
          ) : null}
        </View>
      ))}

      {total ? (
        total.exact ? (
          <View accessible accessibilityLabel={`${t("nutrition.add.line.totalLabel")}: ${Math.round(total.low)} kcal`}>
            <AppText variant="title">{`${t("nutrition.add.line.totalLabel")}: ${Math.round(total.low)} kcal`}</AppText>
            <AppText variant="caption" tone="muted">{t("nutrition.add.line.totalExact")}</AppText>
          </View>
        ) : (
          <View accessible accessibilityLabel={`${t("nutrition.add.line.totalLabel")}: ${Math.round(total.low)}–${Math.round(total.high)} kcal`}>
            <AppText variant="label">{t("nutrition.add.line.totalLabel")}</AppText>
            <RangeValue low={total.low} high={total.high} unit="kcal" size="tile" source={t("nutrition.add.line.estimate")} />
          </View>
        )
      ) : null}

      {rows.length > 0 ? <Button label={tp("nutrition.add.line.confirm", loggable.length)} onPress={() => void confirm()} disabled={saving || loggable.length === 0} /> : null}
    </>
  );
}
