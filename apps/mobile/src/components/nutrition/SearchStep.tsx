// "Search" source of the phone add-meal screen: one search field (own foods at once, Open Food Facts on request),
// barcode scan, "eat again", favourites, recent and generic results. Presentational only; AddMeal owns the state.

import { Pressable, View } from "react-native";
import type { FitsRemainingItem } from "@wydolni/core/food-log";
import { isBarcode, type OffFood } from "@wydolni/core/off";
import type { GenericFood } from "@wydolni/core/generic-foods";
import { dishDetails } from "@wydolni/core/polish-dishes";
import type { Food } from "@wydolni/data/nutrition";
import { isDishFood } from "@wydolni/data/nutrition-day";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useAppTheme } from "@/theme";
import { OffAttribution } from "./BarcodeScanner";
import { offAvailable } from "./offClient";
import { Note, fmt } from "./parts";
import { foodLabel as label } from "./PickedFoodStep";

export type OffState = { kind: "idle" | "loading" } | { kind: "done"; products: OffFood[] } | { kind: "message"; text: string };

/** Serving line and ingredient list for a dish search result. */
function dishLine(code: string): string {
  const d = dishDetails(code);
  if (!d) return "";
  return `${t("nutrition.add.dishServing", { label: d.servingLabel, kcal: fmt(d.kcal, 0) })} — ${d.ingredients.map((x) => `${x.name} ${fmt(x.grams, 0)} g`).join(", ")}`;
}

/** Product row: whole row picks, a star toggles the favourite. */
function FoodRow({ food, favorite, frequent = false, onPick, onToggle }: { food: Food; favorite: boolean; frequent?: boolean; onPick: () => void; onToggle: () => void }) {
  const { c } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", borderTopWidth: borderWidth.hairline, borderTopColor: c.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("nutrition.add.pickFood", { name: label(food) })}
        onPress={onPick}
        style={{ flex: 1, minHeight: layout.touch, paddingVertical: space.sm, justifyContent: "center" }}
      >
        <AppText numberOfLines={2}>{label(food)}</AppText>
        <AppText variant="caption" tone="muted">
          {t("nutrition.off.per100", { kcal: fmt(food.kcal_per_100g, 0) })}
          {frequent ? ` · ${t("nutrition.add.frequent")}` : ""}
        </AppText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: favorite }}
        accessibilityLabel={favorite ? t("nutrition.add.unfavorite", { name: food.name }) : t("nutrition.add.favorite", { name: food.name })}
        onPress={onToggle}
        style={{ minWidth: layout.touch, minHeight: layout.touch, alignItems: "center", justifyContent: "center" }}
      >
        <AppText variant="title" tone={favorite ? "ink" : "muted"}>
          {favorite ? "★" : "☆"}
        </AppText>
      </Pressable>
    </View>
  );
}

export interface SearchStepProps {
  query: string;
  off: OffState;
  eatAgain: Food[];
  /** Usual foods that fit what is left of today (at most three); empty hides the row. */
  fits: FitsRemainingItem[];
  onPickFit: (item: FitsRemainingItem) => void;
  favorites: Food[];
  recent: Food[];
  favoriteIds: Set<string>;
  own: Food[];
  /** own results the user logs often (shown with "Często") */
  frequentIds?: ReadonlySet<string>;
  generic: GenericFood[];
  onQuery: (text: string) => void;
  onSearchOff: () => void;
  onScan: () => void;
  onPick: (food: Food) => void;
  onToggle: (food: Food) => void;
  onPickGeneric: (food: GenericFood) => void;
  onPickOff: (food: OffFood) => void;
}

export function SearchStep(props: SearchStepProps) {
  const { c } = useAppTheme();
  const { query, off, eatAgain, fits, onPickFit, favorites, recent, favoriteIds, own, frequentIds, generic, onQuery, onSearchOff, onScan, onPick, onToggle, onPickGeneric, onPickOff } = props;
  const q = query.trim();
  return (
      <View style={{ gap: space.sm }}>
        <Field
          label={t("nutrition.add.searchLabel")}
          value={query}
          onChangeText={(text) => {
            onQuery(text);
          }}
          returnKeyType="search"
          onSubmitEditing={onSearchOff}
          hint={t("nutrition.add.searchHint")}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button
            label={off.kind === "loading" ? t("nutrition.off.searching") : isBarcode(q) ? t("nutrition.barcode.find") : t("nutrition.add.searchOff")}
            variant="secondary"
            disabled={q.length < 2 || off.kind === "loading" || !offAvailable}
            onPress={onSearchOff}
          />
          <Button label={t("nutrition.barcode.scan")} variant="secondary" onPress={onScan} />
        </View>
        {!offAvailable ? <Note text={t("nutrition.barcode.needsServer")} /> : null}

        {q === "" ? (
          <>
            {fits.length > 0 ? (
              <View style={{ gap: space.xs }}>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.add.fitsTitle")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                  {fits.map((i) => (
                    <Pressable
                      key={i.key}
                      accessibilityRole="button"
                      accessibilityLabel={t("nutrition.add.fitsChip", { name: i.name, grams: i.grams ?? 0, kcal: i.kcal })}
                      onPress={() => onPickFit(i)}
                      style={{
                        minHeight: layout.touch,
                        maxWidth: "100%",
                        paddingHorizontal: space.md,
                        justifyContent: "center",
                        borderRadius: radius.control,
                        borderWidth: borderWidth.hairline,
                        borderColor: c.lineStrong,
                        backgroundColor: c.surface,
                      }}
                    >
                      <AppText variant="label" numberOfLines={2}>
                        {t("nutrition.add.fitsChip", { name: i.name, grams: i.grams ?? 0, kcal: i.kcal })}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {eatAgain.length > 0 ? (
              <View style={{ gap: space.xs }}>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.add.eatAgain")}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.add.eatAgainHint")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                  {eatAgain.map((f) => (
                    <Pressable
                      key={f.id}
                      accessibilityRole="button"
                      accessibilityLabel={t("nutrition.add.pickFood", { name: label(f) })}
                      onPress={() => onPick(f)}
                      style={{
                        minHeight: layout.touch,
                        maxWidth: "100%",
                        paddingHorizontal: space.md,
                        justifyContent: "center",
                        borderRadius: radius.control,
                        borderWidth: borderWidth.hairline,
                        borderColor: c.lineStrong,
                        backgroundColor: c.surface,
                      }}
                    >
                      <AppText variant="label" numberOfLines={2}>
                        {f.name}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {favorites.length > 0 ? (
              <View>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.add.favorites")}
                </AppText>
                {favorites.map((f) => (
                  <FoodRow key={f.id} food={f} favorite onPick={() => onPick(f)} onToggle={() => onToggle(f)} />
                ))}
              </View>
            ) : null}
            {eatAgain.length === 0 && favorites.length === 0 && recent.length === 0 ? <Note text={t("nutrition.add.emptyStart")} /> : null}
            {recent.length > 0 ? (
              <View>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.add.recent")}
                </AppText>
                {recent.map((f) => (
                  <FoodRow key={f.id} food={f} favorite={favoriteIds.has(f.id)} onPick={() => onPick(f)} onToggle={() => onToggle(f)} />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <View>
            <AppText variant="caption" tone="muted">
              {t("nutrition.add.ownResults")}
            </AppText>
            {own.length === 0 ? (
              <AppText tone="muted">{t("nutrition.add.noOwnResults")}</AppText>
            ) : (
              own.map((f) => <FoodRow key={f.id} food={f} favorite={favoriteIds.has(f.id)} frequent={frequentIds?.has(f.id) ?? false} onPick={() => onPick(f)} onToggle={() => onToggle(f)} />)
            )}
          </View>
        )}

        {generic.length > 0 ? (
          <View>
            <AppText variant="caption" tone="muted">
              {t("nutrition.add.genericResults")}
            </AppText>
            {generic.map((f) => (
              <Pressable
                key={f.code}
                accessibilityRole="button"
                accessibilityLabel={t("nutrition.add.pickFood", { name: f.name })}
                onPress={() => onPickGeneric(f)}
                style={{ minHeight: layout.touch, paddingVertical: space.sm, justifyContent: "center" }}
              >
                <AppText numberOfLines={2}>{isDishFood(f) ? `${f.name} · ${t("nutrition.add.dishBadge")}` : f.name}</AppText>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.off.per100", { kcal: fmt(f.kcal, 0) })}
                </AppText>
                {isDishFood(f) ? (
                  <AppText variant="caption" tone="muted">
                    {dishLine(f.code)}
                  </AppText>
                ) : null}
              </Pressable>
            ))}
          </View>
        ) : null}

        {off.kind === "message" ? <Note text={off.text} tone="warn" /> : null}
        {off.kind === "done" ? (
          <View>
            <AppText variant="caption" tone="muted">
              Open Food Facts
            </AppText>
            {off.products.map((p) => (
              <View key={p.code} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, paddingVertical: space.sm }}>
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: space.xs }}>
                  <AppText>{label(p)}</AppText>
                  <AppText variant="caption" tone="muted">
                    {t("nutrition.off.per100", { kcal: fmt(p.kcal, 0) })}
                  </AppText>
                  <OffAttribution code={p.code} />
                </View>
                <Button
                  label={t("nutrition.off.pick")}
                  variant="ghost"
                  accessibilityLabel={t("nutrition.off.pickItem", { name: label(p) })}
                  onPress={() => onPickOff(p)}
                />
              </View>
            ))}
            <AppText variant="caption" tone="muted">
              {t("nutrition.off.note")}
            </AppText>
          </View>
        ) : null}
      </View>
  );
}
