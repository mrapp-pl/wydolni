// Dodawanie posiłku na telefonie: jedna wyszukiwarka (własne produkty od razu, Open Food Facts na żądanie przez serwer),
// ulubione i ostatnie, skaner kodów, szablony, szybkie kcal; ilość w g / porcjach / sztukach.

import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { TEMPLATE_SCALE_STEPS, scaleTemplateItems, templateTotals } from "@wydolni/core/meal-template";
import { warsawHour } from "@wydolni/core/activity-model";
import { type AmountUnit, amountUnits, mealTypeForHour, scaleFood } from "@wydolni/core/meals";
import { portionGramsFor, rangeFor, type PersonalPortion } from "@wydolni/core/personal-portions";
import { isBarcode, type OffFood } from "@wydolni/core/off";
import { filterFoods, MEAL_TYPES, parseTemplateItems, type Food, type MealTemplate, type MealType, type NutritionRepo } from "@wydolni/data/nutrition";
import type { GenericFood } from "@wydolni/core/generic-foods";
import { dishDetails } from "@wydolni/core/polish-dishes";
import { foodEntry, genericToFoodInput, isDishFood, offToFoodInput, searchGenericFoods } from "@wydolni/data/nutrition-day";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { PortionStepper } from "@/components/ui/PortionStepper";
import { useToast } from "@/components/ui/Toast";
import { useAppTheme } from "@/theme";
import { BarcodeScanner, OffAttribution } from "./BarcodeScanner";
import { offAvailable, offLookup } from "./offClient";
import { MyFoods } from "./MyFoods";
import { TemplateRow } from "./TemplateRow";
import { Chips, Note, fmt, readNumber } from "./parts";

type Source = "search" | "templates" | "quick" | "foods";

export interface AddMealData {
  day: string;
  foods: Food[];
  recent: Food[];
  favorites: Set<string>;
  templates: MealTemplate[];
  portions: PersonalPortion[];
}

const label = (f: { name: string; brand: string | null }) => (f.brand ? `${f.name} (${f.brand})` : f.name);

/** Serving line and ingredient list for a dish search result. */
function dishLine(code: string): string {
  const d = dishDetails(code);
  if (!d) return "";
  return `${t("nutrition.add.dishServing", { label: d.servingLabel, kcal: fmt(d.kcal, 0) })} — ${d.ingredients.map((x) => `${x.name} ${fmt(x.grams, 0)} g`).join(", ")}`;
}

/** Grupa posiłku wg pory dnia w Europe/Warsaw (do zmiany w formularzu). */
function defaultMealType(): MealType {
  return mealTypeForHour(warsawHour(new Date()) ?? 12);
}

/** Wiersz produktu: wybór całym wierszem + gwiazdka ulubionych. */
function FoodRow({ food, favorite, onPick, onToggle }: { food: Food; favorite: boolean; onPick: () => void; onToggle: () => void }) {
  const { c } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", borderTopWidth: borderWidth.hairline, borderTopColor: c.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("nutrition.add.pickFood", { name: label(food) })}
        onPress={onPick}
        style={{ flex: 1, minHeight: layout.touch, paddingVertical: space.sm, justifyContent: "center" }}
      >
        <AppText numberOfLines={1}>{label(food)}</AppText>
        <AppText variant="caption" tone="muted">
          {t("nutrition.off.per100", { kcal: fmt(food.kcal_per_100g, 0) })}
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

export function AddMeal({ data, repo, onSaved }: { data: AddMealData; repo: NutritionRepo; onSaved: () => void }) {
  const { c } = useAppTheme();
  const toast = useToast();
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [templateScale, setTemplateScale] = useState("1");
  const [source, setSource] = useState<Source>("search");
  const [query, setQuery] = useState("");
  const [off, setOff] = useState<{ kind: "idle" | "loading" } | { kind: "done"; products: OffFood[] } | { kind: "message"; text: string }>({ kind: "idle" });
  const [picked, setPicked] = useState<{ kind: "food"; food: Food } | { kind: "off"; food: OffFood } | null>(null);
  const [unit, setUnit] = useState<AmountUnit>("g");
  const [amount, setAmount] = useState("100");
  const [quick, setQuick] = useState({ kcal: "", protein: "", carbs: "", fat: "", name: "" });
  const [scanner, setScanner] = useState(false);
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const savingRef = useRef(false); // synchronous guard: two taps before the state re-render

  const [eatAgain, setEatAgain] = useState<Food[]>([]);
  const { day } = data;
  useEffect(() => {
    let live = true;
    void repo.eatAgain(day, mealType).then((foods) => {
      if (live) setEatAgain(foods);
    });
    return () => {
      live = false;
    };
  }, [repo, day, mealType, data.recent]);

  const q = query.trim();
  const own = q ? filterFoods(data.foods, q).slice(0, 15) : [];
  const ownNames = new Set(data.foods.map((f) => f.name));
  const generic = q.length >= 2 && !isBarcode(q) ? searchGenericFoods(q, ownNames) : [];
  const favorites = data.foods.filter((f) => data.favorites.has(f.id));
  const usualRange = picked?.kind === "food" ? rangeFor(data.portions, picked.food.id, "g") : undefined;
  const a = readNumber(amount, 0.1, 5000);
  const entry = picked?.kind === "food" && a !== null && !Number.isNaN(a) ? foodEntry(picked.food, a, unit) : null;
  const offPreview =
    picked?.kind === "off" && a !== null && !Number.isNaN(a)
      ? scaleFood({ kcal: picked.food.kcal, proteinG: picked.food.proteinG, carbsG: picked.food.carbsG, fatG: picked.food.fatG }, a)
      : null;

  function pickFood(food: Food) {
    const units = amountUnits({ servingG: food.serving_g, pieceG: food.piece_g });
    const u: AmountUnit = units.includes("piece") ? "piece" : units.includes("serving") ? "serving" : "g";
    setPicked({ kind: "food", food });
    setUnit(u);
    // The user's own usual amount (needs enough logged meals); otherwise the default as before.
    const usual = portionGramsFor(data.portions, food.id, "g", 0);
    if (usual.personal) {
      setUnit("g");
      setAmount(String(usual.grams));
    } else setAmount(u === "g" ? "100" : "1");
    setTried(false);
    setStatus(null);
  }

  async function searchOff() {
    if (q.length < 2 || off.kind === "loading") return;
    setOff({ kind: "loading" });
    const res = await offLookup(q);
    if (res.kind === "ok") {
      setOff(res.products.length > 0 ? { kind: "done", products: res.products } : { kind: "message", text: isBarcode(q) ? t("nutrition.barcode.notFound") : t("nutrition.off.empty") });
    } else {
      setOff({
        kind: "message",
        text: res.kind === "rateLimited" ? t("nutrition.off.rateLimited") : res.kind === "unavailable" ? t("nutrition.barcode.needsServer") : t("nutrition.off.error"),
      });
    }
  }

  async function pickGeneric(food: GenericFood) {
    const saved = await repo.findOrAddFood(genericToFoodInput(food));
    pickFood(saved);
    onSaved();
  }

  async function toggle(food: Food) {
    await repo.toggleFavorite(food.id);
    onSaved();
  }

  /** Confirms a save with a shared toast whose "Undo" removes exactly the entries just added. */
  function confirmWithUndo(message: string, ids: readonly string[]) {
    toast.show({ message, undoLabel: t("common.undo"), onUndo: () => void repo.removeMeals(ids).then(() => { setStatus(null); onSaved(); }) });
  }

  function done(name: string, ids: readonly string[]) {
    confirmWithUndo(t("nutrition.add.added", { name }), ids);
    setStatus(t("nutrition.add.added", { name }));
    setPicked(null);
    setTried(false);
    setQuick({ kcal: "", protein: "", carbs: "", fat: "", name: "" });
    onSaved();
  }

  /** One write at a time; a rejected write keeps the form values and shows the shared save error. */
  async function submit() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      await save();
    } catch {
      setSaveFailed(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function save() {
    setTried(true);
    if (source === "search" && picked?.kind === "food") {
      if (!entry) return;
      const row = await repo.addMeal({ day: data.day, meal_type: mealType, name: picked.food.name, ...entry });
      done(picked.food.name, [row.id]);
    } else if (source === "search" && picked?.kind === "off") {
      if (a === null || Number.isNaN(a)) return;
      const saved = await repo.addFood(offToFoodInput(picked.food));
      const e = foodEntry(saved, a, "g");
      if (!e) return;
      const row = await repo.addMeal({ day: data.day, meal_type: mealType, name: saved.name, ...e });
      done(saved.name, [row.id]);
    } else if (source === "quick") {
      const k = readNumber(quick.kcal, 0, 10000);
      const p = readNumber(quick.protein, 0, 1000);
      const c = readNumber(quick.carbs, 0, 1000);
      const f = readNumber(quick.fat, 0, 1000);
      if (k === null || [k, p, c, f].some((v) => Number.isNaN(v))) return;
      const name = quick.name.trim() || t("nutrition.add.quickDefaultName");
      const row = await repo.addMeal({ day: data.day, meal_type: mealType, name, kcal: k, protein_g: p, carbs_g: c, fat_g: f });
      done(name, [row.id]);
    }
  }

  const bad = (text: string, min: number, max: number, required = false) => {
    const v = readNumber(text, min, max);
    return tried && (Number.isNaN(v) || (required && v === null)) ? t("nutrition.errors.range", { min, max }) : undefined;
  };

  const sizes: Record<AmountUnit, number | null> = { g: null, serving: picked?.kind === "food" ? picked.food.serving_g : null, piece: picked?.kind === "food" ? picked.food.piece_g : null };

  return (
    <Card>
      <AppText variant="title">{t("nutrition.add.title")}</AppText>
      <Chips label={t("nutrition.add.mealType")} options={MEAL_TYPES.map((m) => ({ value: m, label: t(`nutrition.meals.types.${m}`) }))} value={mealType} onChange={setMealType} />
      <Chips
        label={t("nutrition.add.source")}
        options={(["search", "templates", "quick", "foods"] as const).map((s) => ({ value: s, label: t(`nutrition.add.sources.${s}`) }))}
        value={source}
        onChange={(s) => {
          setSource(s);
          setTried(false);
          setStatus(null);
        }}
      />

      {source === "search" && picked ? (
        <View style={{ gap: space.sm }}>
          <AppText variant="caption" tone="muted">
            {t("nutrition.off.picked")}
          </AppText>
          <AppText variant="label">{label(picked.food)}</AppText>
          <AppText variant="caption" tone="muted">
            {t("nutrition.off.per100", { kcal: fmt(picked.kind === "food" ? picked.food.kcal_per_100g : picked.food.kcal, 0) })}
          </AppText>
          {picked.kind === "off" ? <OffAttribution code={picked.food.code} /> : picked.food.off_code ? <OffAttribution code={picked.food.off_code} /> : null}
          {picked.kind === "food" && amountUnits({ servingG: picked.food.serving_g, pieceG: picked.food.piece_g }).length > 1 ? (
            <Chips
              label={t("nutrition.add.unit")}
              options={amountUnits({ servingG: picked.food.serving_g, pieceG: picked.food.piece_g }).map((u) => ({
                value: u,
                label: t(`nutrition.add.units.${u}`, { grams: fmt(sizes[u] ?? 0) }),
              }))}
              value={unit}
              onChange={(u) => {
                setUnit(u);
                setAmount(u === "g" ? "100" : "1");
              }}
            />
          ) : null}
          {picked.kind === "off" || unit === "g" ? (
            <PortionStepper
              label={t("nutrition.add.portionSlider")}
              decreaseLabel={t("nutrition.add.portionLess")}
              increaseLabel={t("nutrition.add.portionMore")}
              value={a !== null && !Number.isNaN(a) ? a : 100}
              max={5000}
              onChange={(g) => setAmount(String(g))}
            />
          ) : null}
          <Field
            label={picked.kind === "food" && unit !== "g" ? t("nutrition.add.amount") : t("nutrition.add.grams")}
            keyboardType="decimal-pad"
            numeric
            value={amount}
            onChangeText={setAmount}
            error={bad(amount, 0.1, 5000, true)}
          />
          {usualRange ? <Note text={t("nutrition.add.usualPortion", { low: usualRange.low, high: usualRange.high })} /> : null}
          {entry || offPreview ? (
            <AppText variant="number">
              {entry
                ? `${t("nutrition.grams", { value: fmt(entry.grams ?? 0) })} · ${t("nutrition.kcal", { value: fmt(entry.kcal, 0) })}`
                : t("nutrition.kcal", { value: fmt(offPreview!.kcal, 0) })}
            </AppText>
          ) : null}
          <Button label={picked.kind === "off" ? t("nutrition.off.addMeal") : t("nutrition.add.submit")} onPress={() => void submit()} disabled={saving} />
          <Button label={t("nutrition.off.change")} variant="ghost" onPress={() => setPicked(null)} />
        </View>
      ) : null}

      {source === "search" && !picked ? (
        <View style={{ gap: space.sm }}>
          <Field
            label={t("nutrition.add.searchLabel")}
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setOff({ kind: "idle" });
            }}
            returnKeyType="search"
            onSubmitEditing={() => void searchOff()}
            hint={t("nutrition.add.searchHint")}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Button
              label={off.kind === "loading" ? t("nutrition.off.searching") : isBarcode(q) ? t("nutrition.barcode.find") : t("nutrition.add.searchOff")}
              variant="secondary"
              disabled={q.length < 2 || off.kind === "loading" || !offAvailable}
              onPress={() => void searchOff()}
            />
            <Button label={t("nutrition.barcode.scan")} variant="secondary" onPress={() => setScanner(true)} />
          </View>
          {!offAvailable ? <Note text={t("nutrition.barcode.needsServer")} /> : null}

          {q === "" ? (
            <>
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
                        onPress={() => pickFood(f)}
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
                        <AppText variant="label" numberOfLines={1}>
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
                    <FoodRow key={f.id} food={f} favorite onPick={() => pickFood(f)} onToggle={() => void toggle(f)} />
                  ))}
                </View>
              ) : null}
              {eatAgain.length === 0 && favorites.length === 0 && data.recent.length === 0 ? <Note text={t("nutrition.add.emptyStart")} /> : null}
              {data.recent.length > 0 ? (
                <View>
                  <AppText variant="caption" tone="muted">
                    {t("nutrition.add.recent")}
                  </AppText>
                  {data.recent.map((f) => (
                    <FoodRow key={f.id} food={f} favorite={data.favorites.has(f.id)} onPick={() => pickFood(f)} onToggle={() => void toggle(f)} />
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
                own.map((f) => <FoodRow key={f.id} food={f} favorite={data.favorites.has(f.id)} onPick={() => pickFood(f)} onToggle={() => void toggle(f)} />)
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
                  onPress={() => void pickGeneric(f)}
                  style={{ minHeight: layout.touch, paddingVertical: space.sm, justifyContent: "center" }}
                >
                  <AppText numberOfLines={1}>{isDishFood(f) ? `${f.name} · ${t("nutrition.add.dishBadge")}` : f.name}</AppText>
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
                <View key={p.code} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.sm }}>
                  <View style={{ flex: 1, gap: space.xs }}>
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
                    onPress={() => {
                      setPicked({ kind: "off", food: p });
                      setAmount("100");
                    }}
                  />
                </View>
              ))}
              <AppText variant="caption" tone="muted">
                {t("nutrition.off.note")}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      {source === "templates" ? (
        data.templates.length === 0 ? (
          <Note text={t("nutrition.add.noTemplates")} />
        ) : (
          <>
            <Chips
              label={t("nutrition.add.templateScale")}
              options={TEMPLATE_SCALE_STEPS.map((step) => ({ value: String(step), label: t("nutrition.add.templateScaleOption", { factor: String(step).replace(".", ",") }) }))}
              value={templateScale}
              onChange={setTemplateScale}
            />
            {data.templates.map((tpl) => {
              const items = scaleTemplateItems(parseTemplateItems(tpl.items), Number(templateScale));
              return (
                <TemplateRow
                  key={tpl.id}
                  name={tpl.name}
                  line={t("nutrition.add.templateLine", { count: items.length, kcal: fmt(templateTotals(items).kcal, 0) })}
                  onApply={() =>
                    void repo.applyTemplateTracked(tpl.id, data.day, mealType, Number(templateScale)).then((ids) => {
                      setStatus(t("nutrition.add.templateAdded", { name: tpl.name }));
                      if (ids.length > 0) confirmWithUndo(t("nutrition.add.templateAdded", { name: tpl.name }), ids);
                      onSaved();
                    })
                  }
                  onRename={async (next) => {
                    const saved = await repo.renameTemplate(tpl.id, next);
                    if (saved !== "") {
                      setStatus(t("nutrition.add.templateRenamed", { name: saved }));
                      onSaved();
                    }
                    return saved;
                  }}
                  onRemove={() =>
                    void repo.removeTemplate(tpl.id).then(() => {
                      setStatus(t("nutrition.add.templateRemoved", { name: tpl.name }));
                      onSaved();
                    })
                  }
                />
              );
            })}
          </>
        )
      ) : null}

      {source === "foods" ? <MyFoods foods={data.foods} repo={repo} onChanged={onSaved} /> : null}

      {source === "quick" ? (
        <>
          <AppText variant="caption" tone="muted">
            {t("nutrition.add.quickHint")}
          </AppText>
          <Field label={t("nutrition.add.kcal")} keyboardType="decimal-pad" numeric value={quick.kcal} onChangeText={(v) => setQuick({ ...quick, kcal: v })} error={bad(quick.kcal, 0, 10000, true)} />
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Field label={t("nutrition.macros.protein")} keyboardType="decimal-pad" numeric value={quick.protein} onChangeText={(v) => setQuick({ ...quick, protein: v })} error={bad(quick.protein, 0, 1000)} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t("nutrition.macros.carbs")} keyboardType="decimal-pad" numeric value={quick.carbs} onChangeText={(v) => setQuick({ ...quick, carbs: v })} error={bad(quick.carbs, 0, 1000)} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t("nutrition.macros.fat")} keyboardType="decimal-pad" numeric value={quick.fat} onChangeText={(v) => setQuick({ ...quick, fat: v })} error={bad(quick.fat, 0, 1000)} />
            </View>
          </View>
          <Field label={t("nutrition.add.quickName")} value={quick.name} onChangeText={(v) => setQuick({ ...quick, name: v })} />
          <Button label={t("nutrition.add.submit")} onPress={() => void submit()} disabled={saving} />
        </>
      ) : null}

      {saveFailed ? (
        <AppText tone="bad" accessibilityLiveRegion="polite">
          {t("common.saveError")}
        </AppText>
      ) : null}

      {status ? (
        <AppText tone="ok" accessibilityLiveRegion="polite">
          {`✓ ${status}`}
        </AppText>
      ) : null}

      <BarcodeScanner
        visible={scanner}
        onClose={() => setScanner(false)}
        onSave={async (food) => {
          const saved = await repo.addFood(offToFoodInput(food));
          setStatus(t("nutrition.barcode.saved", { name: saved.name }));
          onSaved();
          pickFood(saved);
        }}
      />
    </Card>
  );
}
