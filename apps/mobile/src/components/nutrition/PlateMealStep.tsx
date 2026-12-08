// "Whole plate" source of the phone add-meal screen: the user picks 2–4 foods, weighs the plate once and says roughly how
// much of each there is (less / usual / more). `splitPlate` from `@wydolni/core` turns that into whole grams, each can be
// corrected. No AI, no network. Nothing is saved until the user confirms; the save itself stays in AddMeal.

import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { PLATE_SHARES, PLATE_SHARE_WEIGHT, splitPlate, type PlateShare } from "@wydolni/core/plate-split";
import type { GenericFood } from "@wydolni/core/generic-foods";
import { filterFoods, type Food } from "@wydolni/data/nutrition";
import { searchGenericFoods } from "@wydolni/data/nutrition-day";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useAppTheme } from "@/theme";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useFieldChain } from "@/components/ui/keyboard";
import { Chips, fmt, readNumber } from "./parts";
import { foodLabel } from "./PickedFoodStep";

export const PLATE_MAX_ITEMS = 4;

type Item = { key: string; food: Food; share: PlateShare };

export interface PlateLine {
  food: Food;
  grams: number;
}

export function PlateMealStep({
  foods,
  saving,
  failed,
  onResolveGeneric,
  onConfirm,
}: {
  foods: readonly Food[];
  saving: boolean;
  failed: boolean;
  /** Saves a generic food as the user's own (same as the search step) and returns it. */
  onResolveGeneric: (food: GenericFood) => Promise<Food>;
  /** Resolves true once the lines are saved (the step then clears itself); false keeps the values for a retry. */
  onConfirm: (lines: PlateLine[]) => Promise<boolean>;
}) {
  const { c } = useAppTheme();
  const [items, setItems] = useState<Item[]>([]);
  const [query, setQuery] = useState("");
  const [plateText, setPlateText] = useState("");
  const [tareText, setTareText] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const counter = useRef(0);

  const total = readNumber(plateText, 1, 5000);
  const tare = tareText.trim() === "" ? 0 : readNumber(tareText, 0, 5000);
  const totalOk = total !== null && !Number.isNaN(total);
  const tareOk = tare !== null && !Number.isNaN(tare);
  const split =
    items.length >= 2 && totalOk && tareOk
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
    const value = typed === undefined ? null : readNumber(typed, 1, 5000);
    const invalid = typed !== undefined && typed.trim() !== "" && Number.isNaN(value);
    const computed = valid ? (split.items[idx]?.grams ?? 0) : null;
    // An unparsable edit blocks that row until it is fixed (never falls back silently to the computed grams).
    const grams = invalid ? null : value !== null && !Number.isNaN(value) ? value : computed;
    return { item, invalid, computed, grams };
  });
  const canConfirm = valid && !saving && rows.every((r) => r.grams !== null && r.grams > 0);

  const chain = useFieldChain(2, () => undefined);

  function reset() {
    setItems([]);
    setQuery("");
    setPlateText("");
    setTareText("");
    setEdits({});
  }

  function add(food: Food) {
    if (items.length >= PLATE_MAX_ITEMS) return;
    counter.current += 1;
    setItems((cur) => [...cur, { key: `${counter.current}`, food, share: "normal" }]);
    setEdits({});
    setQuery("");
  }

  async function confirm() {
    if (!canConfirm) return;
    const lines = rows.flatMap((r) => (r.grams === null ? [] : [{ food: r.item.food, grams: r.grams }]));
    if (await onConfirm(lines)) reset();
  }

  const q = query.trim();
  const taken = new Set(items.map((i) => i.food.id));
  const own = q ? filterFoods(foods as Food[], q).filter((f) => !taken.has(f.id)).slice(0, 6) : [];
  const generic = q.length >= 2 ? searchGenericFoods(q, new Set(foods.map((f) => f.name))).slice(0, 6) : [];

  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="caption" tone="muted">
        {t("nutrition.add.plateMode.hint")}
      </AppText>

      {items.map((item) => (
        <View key={item.key} style={{ gap: space.sm, padding: space.md, borderRadius: radius.control, borderWidth: 1, borderColor: c.line }}>
          <AppText variant="title">{foodLabel(item.food)}</AppText>
          <Chips
            label={t("nutrition.add.plateMode.share", { name: item.food.name })}
            options={PLATE_SHARES.map((s) => ({ value: s, label: t(`nutrition.add.plateMode.shares.${s}`) }))}
            value={item.share}
            onChange={(share) => {
              setItems((cur) => cur.map((x) => (x.key === item.key ? { ...x, share } : x)));
              setEdits({});
            }}
          />
          <Button
            label={t("nutrition.add.plateMode.remove", { name: item.food.name })}
            variant="ghost"
            onPress={() => {
              setItems((cur) => cur.filter((x) => x.key !== item.key));
              setEdits({});
            }}
          />
        </View>
      ))}

      {items.length < PLATE_MAX_ITEMS ? (
        <View style={{ gap: space.xs }}>
          <Field label={t("nutrition.add.searchLabel")} value={query} onChangeText={setQuery} returnKeyType="search" />
          {[...own.map((f) => ({ id: f.id, name: foodLabel(f), pick: () => add(f) })), ...generic.map((g) => ({ id: `g-${g.code}`, name: g.name, pick: () => void onResolveGeneric(g).then(add) }))].map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={t("nutrition.add.pickFood", { name: r.name })}
              onPress={r.pick}
              style={{ minHeight: layout.touch, paddingVertical: space.sm, justifyContent: "center", borderTopWidth: borderWidth.hairline, borderTopColor: c.line }}
            >
              <AppText numberOfLines={2}>{r.name}</AppText>
            </Pressable>
          ))}
        </View>
      ) : (
        <AppText variant="caption" tone="muted">
          {t("nutrition.add.plateMode.full", { max: PLATE_MAX_ITEMS })}
        </AppText>
      )}
      {items.length === 1 ? (
        <AppText variant="caption" tone="muted">
          {t("nutrition.add.plateMode.needTwo")}
        </AppText>
      ) : null}

      {items.length >= 2 ? (
        <>
          <Field
            label={t("nutrition.add.plateMode.plate")}
            keyboardType="decimal-pad"
            numeric
            value={plateText}
            onChangeText={(v) => {
              setPlateText(v);
              setEdits({});
            }}
            {...chain(0)}
          />
          <Field
            label={t("nutrition.add.plateMode.tare")}
            keyboardType="decimal-pad"
            numeric
            value={tareText}
            onChangeText={(v) => {
              setTareText(v);
              setEdits({});
            }}
            {...chain(1)}
          />
          {showInvalid ? (
            <AppText tone="bad" accessibilityLiveRegion="polite">
              {t("nutrition.add.plateMode.invalid")}
            </AppText>
          ) : null}
        </>
      ) : null}

      {valid
        ? rows.map(({ item, invalid, computed }) => (
            <Field
              key={item.key}
              label={t("nutrition.add.plateMode.gramsLabel", { name: item.food.name })}
              keyboardType="decimal-pad"
              numeric
              value={edits[item.key] ?? fmt(computed ?? 0, 0)}
              onChangeText={(v) => setEdits((prev) => ({ ...prev, [item.key]: v }))}
              error={invalid ? t("nutrition.errors.range", { min: 1, max: 5000 }) : undefined}
            />
          ))
        : null}

      {failed ? (
        <AppText tone="bad" accessibilityLiveRegion="polite">
          {t("nutrition.add.plateMode.saveFailed")}
        </AppText>
      ) : null}
      {valid ? <Button label={t("nutrition.add.plateMode.confirm")} onPress={() => void confirm()} disabled={!canConfirm} /> : null}
    </View>
  );
}

