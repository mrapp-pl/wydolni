// Dodawanie posiłku na telefonie: jedna wyszukiwarka (własne produkty od razu, Open Food Facts na żądanie przez serwer),
// ulubione i ostatnie, skaner kodów, szablony, szybkie kcal; ilość w g / porcjach / sztukach.
// Kroki ekranu to osobne komponenty prezentacyjne (SearchStep, PickedFoodStep, TemplatesStep, QuickMealStep);
// tu zostaje stan, zapis i cofanie.

import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { warsawHour } from "@wydolni/core/activity-model";
import { mealTimeToIso, parseMealTime } from "@wydolni/core/eating-window";
import { fitsOwnFoods, type FoodLogEntry } from "@wydolni/core/food-log";
import { mealTimeFieldState, usualMealTime } from "@wydolni/core/meal-time";
import { learnedMealTypeForHour, type MealTimeSample } from "@wydolni/core/meal-type-habits";
import { type AmountUnit, amountUnits, scaleFood } from "@wydolni/core/meals";
import { usualMealIds } from "@wydolni/core/meal-review";
import { portionChips, portionGramsFor, rangeFor, type PersonalPortion } from "@wydolni/core/personal-portions";
import { isBarcode } from "@wydolni/core/off";
import { isFrequentFood, rankFoodResults } from "@wydolni/core/food-search-rank";
import { filterFoods, MEAL_TYPES, type Food, type MealTemplate, type MealType, type NutritionRepo } from "@wydolni/data/nutrition";
import type { GenericFood } from "@wydolni/core/generic-foods";
import { foodEntry, genericToFoodInput, logResolvedLineItems, offToFoodInput, searchGenericFoods, type ResolvedLineItem } from "@wydolni/data/nutrition-day";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { attempt } from "@wydolni/data/attempt";
import { ErrorText } from "@/components/ui/ErrorText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { BarcodeScanner } from "./BarcodeScanner";
import { offLookup } from "./offClient";
import { LineMealStep } from "./LineMealStep";
import { Chips, readNumber } from "./parts";
import { PlateMealStep, type PlateLine } from "./PlateMealStep";
import { PickedFoodStep, type PickedItem } from "./PickedFoodStep";
import { EMPTY_QUICK, QuickMealStep } from "./QuickMealStep";
import { SearchStep, type OffState } from "./SearchStep";
import { TemplatesStep } from "./TemplatesStep";
import { UsualMealStep } from "./UsualMealStep";

export type AddMealSource = "search" | "line" | "plate" | "usual" | "templates" | "quick";
type Source = AddMealSource;

/** Order from the add row above the meals: open this step (and the barcode camera); `n` changes on every tap. */
export interface AddMealRequest {
  source: AddMealSource;
  scan?: boolean;
  n: number;
}

export interface AddMealData {
  day: string;
  foods: Food[];
  recent: Food[];
  favorites: Set<string>;
  templates: MealTemplate[];
  portions: PersonalPortion[];
}

/** Grupa posiłku wg pory dnia w Europe/Warsaw (do zmiany w formularzu). */
function defaultMealType(samples: readonly MealTimeSample<MealType>[] = []): MealType {
  return learnedMealTypeForHour(warsawHour(new Date()) ?? 12, samples);
}


export function AddMeal({
  data,
  repo,
  onSaved,
  remaining = null,
  request = null,
}: {
  data: AddMealData;
  repo: NutritionRepo;
  onSaved: () => void;
  /** What is left of today's target; null without a target (no "fits what is left" chips). */
  remaining?: { kcal: number; proteinG: number } | null;
  /** Tap in the add row: switch to that step; a new `n` repeats it even for the same step. */
  request?: AddMealRequest | null;
}) {
  const toast = useToast();
  const [mealType, setMealType] = useState<MealType>(() => defaultMealType());
  const typeTouched = useRef(false);
  const [templateScale, setTemplateScale] = useState("1");
  const [source, setSource] = useState<Source>("search");
  const [query, setQuery] = useState("");
  const [off, setOff] = useState<OffState>({ kind: "idle" });
  const [picked, setPicked] = useState<PickedItem | null>(null);
  const [unit, setUnit] = useState<AmountUnit>("g");
  const [amount, setAmount] = useState("100");
  const [quick, setQuick] = useState(EMPTY_QUICK);
  const [scanner, setScanner] = useState(false);
  const [tried, setTried] = useState(false);
  // "Godzina": null = not touched (now for today, the usual time of the type for another day), "" = "Bez godziny".
  const [timeEdit, setTimeEdit] = useState<string | null>(null);
  const [samples, setSamples] = useState<readonly MealTimeSample<MealType>[]>([]);
  const timeState = () => mealTimeFieldState({ day: data.day, edited: timeEdit, usual: usualMealTime(samples, mealType) });
  const time = timeState();
  const isToday = mealTimeFieldState({ day: data.day, edited: null }).source === "now";
  /** Eating time at the moment of saving (untouched on today = now, this screen stays open all day); undefined = not a time. */
  function readEatenAt(): string | null | undefined {
    const { text } = timeState();
    if (parseMealTime(text).ok) return mealTimeToIso(data.day, text);
    setTried(true);
    return undefined;
  }
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [seenRequest, setSeenRequest] = useState<number | null>(null);
  if (request && request.n !== seenRequest) {
    setSeenRequest(request.n);
    setSource(request.source);
    setTried(false);
    setStatus(null);
    setTimeEdit(null); // a new meal: the time typed for the previous one must not carry over
    if (request.source === "search") setPicked(null);
    if (request.scan) setScanner(true);
  }
  useEffect(() => {
    let active = true;
    void repo.mealTimeSamples(data.day).then((loaded) => {
      if (!active) return;
      setSamples(loaded);
      if (!typeTouched.current) setMealType(defaultMealType(loaded));
    });
    return () => {
      active = false;
    };
  }, [repo, data.day]);
  const savingRef = useRef(false); // synchronous guard: two taps before the state re-render
  const [favFailed, setFavFailed] = useState(false);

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

  // How often each own food was logged lately: equally good search matches put those first (#2164, rule in core).
  const [usage, setUsage] = useState<ReadonlyMap<string, number>>(() => new Map());
  useEffect(() => {
    let live = true;
    void repo.foodUsage(day).then((u) => {
      if (live) setUsage(u);
    });
    return () => {
      live = false;
    };
  }, [repo, day, data.recent]);

  // Usual foods (own entries only) that fit what is left of today: one tap to the portion step.
  const [log, setLog] = useState<FoodLogEntry[]>([]);
  useEffect(() => {
    let live = true;
    void repo.copyLog(day).then((entries) => {
      if (live) setLog(entries);
    });
    return () => {
      live = false;
    };
  }, [repo, day, data.recent]);
  const fits = remaining ? fitsOwnFoods(log, remaining, { today: day, mealType }, new Set(data.foods.map((f) => f.id))) : [];

  const usualFoods = usualMealIds(eatAgain.map((f) => f.id), data.recent.map((f) => f.id))
    .map((id) => eatAgain.find((f) => f.id === id) ?? data.recent.find((f) => f.id === id))
    .filter((f): f is Food => f !== undefined);

  const q = query.trim();
  const own = q ? rankFoodResults(filterFoods(data.foods, q), usage, q).slice(0, 15) : [];
  const ownNames = new Set(data.foods.map((f) => f.name));
  const generic = q.length >= 2 && !isBarcode(q) ? searchGenericFoods(q, ownNames) : [];
  const favorites = data.foods.filter((f) => data.favorites.has(f.id));
  const usualRange = picked?.kind === "food" ? rangeFor(data.portions, picked.food.id, "g") : undefined;
  const usualChips = picked?.kind === "food" ? portionChips(data.portions, picked.food.id, "g") : [];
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
    const result = await attempt(() => repo.toggleFavorite(food.id));
    setFavFailed(!result.ok);
    if (result.ok) onSaved();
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
    setQuick(EMPTY_QUICK);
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
    const eaten_at = readEatenAt();
    if (eaten_at === undefined) return;
    if (source === "search" && picked?.kind === "food") {
      if (!entry) return;
      const row = await repo.addMeal({ day: data.day, meal_type: mealType, eaten_at, name: picked.food.name, ...entry });
      done(picked.food.name, [row.id]);
    } else if (source === "search" && picked?.kind === "off") {
      if (a === null || Number.isNaN(a)) return;
      const saved = await repo.addFood(offToFoodInput(picked.food));
      const e = foodEntry(saved, a, "g");
      if (!e) return;
      const row = await repo.addMeal({ day: data.day, meal_type: mealType, eaten_at, name: saved.name, ...e });
      done(saved.name, [row.id]);
    } else if (source === "quick") {
      const k = readNumber(quick.kcal, 0, 10000);
      const p = readNumber(quick.protein, 0, 1000);
      const c = readNumber(quick.carbs, 0, 1000);
      const f = readNumber(quick.fat, 0, 1000);
      if (k === null || [k, p, c, f].some((v) => Number.isNaN(v))) return;
      const name = quick.name.trim() || t("nutrition.add.quickDefaultName");
      const row = await repo.addMeal({ day: data.day, meal_type: mealType, eaten_at, name, kcal: k, protein_g: p, carbs_g: c, fat_g: f });
      done(name, [row.id]);
    }
  }

  /** Saves the confirmed items of a typed line; on a failure the rows already written are removed, so a retry never doubles a meal. */
  async function saveLine(items: ResolvedLineItem[]): Promise<boolean> {
    if (savingRef.current) return false;
    const eaten_at = readEatenAt();
    if (eaten_at === undefined) return false;
    savingRef.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const ids = await logResolvedLineItems(repo, data.day, mealType, items, eaten_at);
      if (ids.length > 0) confirmWithUndo(tp("nutrition.add.line.added", ids.length), ids);
      setStatus(tp("nutrition.add.line.added", ids.length));
      onSaved();
      return true;
    } catch (error) {
      const saved = (error as { savedIds?: string[] }).savedIds ?? [];
      if (saved.length > 0) await repo.removeMeals(saved).catch(() => undefined);
      setSaveFailed(true);
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  /** Saves the confirmed plate lines; on a failure the rows already written are removed, so a retry never doubles a meal. */
  async function savePlate(lines: PlateLine[]): Promise<boolean> {
    if (savingRef.current) return false;
    const eaten_at = readEatenAt();
    if (eaten_at === undefined) return false;
    savingRef.current = true;
    setSaving(true);
    setSaveFailed(false);
    const ids: string[] = [];
    try {
      for (const { food, grams } of lines) {
        const e = foodEntry(food, grams, "g");
        if (!e) continue;
        const row = await repo.addMeal({ day: data.day, meal_type: mealType, eaten_at, name: food.name, ...e });
        ids.push(row.id);
      }
      const doneKey = source === "usual" ? "nutrition.add.usual.added" : "nutrition.add.plateMode.added";
      if (ids.length > 0) confirmWithUndo(tp(doneKey, ids.length), ids);
      setStatus(tp(doneKey, ids.length));
      onSaved();
      return true;
    } catch {
      if (ids.length > 0) await repo.removeMeals(ids).catch(() => undefined);
      setSaveFailed(true);
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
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
      <Chips label={t("nutrition.add.mealType")} options={MEAL_TYPES.map((m) => ({ value: m, label: t(`nutrition.meals.types.${m}`) }))} value={mealType} onChange={(v) => { typeTouched.current = true; setMealType(v); }} />
      <Field
        label={t("nutrition.add.mealTime")}
        hint={t(time.source === "usual" ? "nutrition.add.mealTimeUsual" : "nutrition.add.mealTimeHint")}
        value={time.text}
        onChangeText={setTimeEdit}
        placeholder={t("nutrition.add.mealTimePlaceholder")}
        keyboardType="numbers-and-punctuation"
        autoCapitalize="none"
        error={tried && !parseMealTime(time.text).ok ? t("nutrition.add.mealTimeInvalid") : undefined}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }} accessibilityRole="toolbar" accessibilityLabel={t("nutrition.add.mealTimeShortcuts")}>
        {isToday ? (
          <Button label={t("nutrition.add.mealTimeNow")} variant="secondary" accessibilityState={{ selected: time.source === "now" }} onPress={() => setTimeEdit(null)} />
        ) : null}
        <Button label={t("nutrition.add.mealTimeNone")} variant="secondary" accessibilityState={{ selected: time.text === "" }} onPress={() => setTimeEdit("")} />
      </View>
      <Chips
        label={t("nutrition.add.source")}
        options={(["search", "line", "plate", "usual", "templates", "quick"] as const).map((s) => ({ value: s, label: t(`nutrition.add.sources.${s}`) }))}
        value={source}
        onChange={(s) => {
          setSource(s);
          setTried(false);
          setStatus(null);
        }}
      />

      {source === "search" && picked ? (
        <PickedFoodStep
          picked={picked}
          unit={unit}
          amount={amount}
          parsedAmount={a}
          entry={entry}
          offPreview={offPreview}
          usualRange={usualRange}
          usualChips={usualChips}
          onUsualChip={(g) => {
            setUnit("g");
            setAmount(String(g));
          }}
          sizes={sizes}
          amountError={bad(amount, 0.1, 5000, true)}
          saving={saving}
          onUnit={(u) => {
            setUnit(u);
            setAmount(u === "g" ? "100" : "1");
          }}
          onAmount={setAmount}
          onSubmit={() => void submit()}
          onChange={() => setPicked(null)}
        />
      ) : null}

      {source === "search" && !picked ? (
        <SearchStep
          query={query}
          off={off}
          eatAgain={eatAgain}
          fits={fits}
          onPickFit={(item) => {
            const food = data.foods.find((f) => f.id === item.foodId);
            if (!food || item.grams === null) return;
            pickFood(food);
            setUnit("g");
            setAmount(String(item.grams));
          }}
          favorites={favorites}
          recent={data.recent}
          favoriteIds={data.favorites}
          frequentIds={new Set(own.filter((f) => isFrequentFood(f.id, usage)).map((f) => f.id))}
          own={own}
          generic={generic}
          onQuery={(text) => {
            setQuery(text);
            setOff({ kind: "idle" });
          }}
          onSearchOff={() => void searchOff()}
          onScan={() => setScanner(true)}
          onPick={pickFood}
          onToggle={(f) => void toggle(f)}
          onPickGeneric={(f) => void pickGeneric(f)}
          onPickOff={(p) => {
            setPicked({ kind: "off", food: p });
            setAmount("100");
          }}
        />
      ) : null}

      {source === "line" ? <LineMealStep foods={data.foods} saving={saving} failed={saveFailed} onConfirm={saveLine} /> : null}

      {source === "plate" ? (
        <PlateMealStep
          foods={data.foods}
          saving={saving}
          failed={saveFailed}
          onResolveGeneric={async (g) => {
            const saved = await repo.findOrAddFood(genericToFoodInput(g));
            onSaved();
            return saved;
          }}
          onConfirm={savePlate}
        />
      ) : null}

      {source === "usual" ? <UsualMealStep foods={usualFoods} portions={data.portions} saving={saving} failed={saveFailed} onConfirm={savePlate} /> : null}

      {source === "templates" ? (
        <TemplatesStep
          templates={data.templates}
          scale={templateScale}
          onScale={setTemplateScale}
          onApply={(tpl) => {
            const eatenAt = readEatenAt();
            if (eatenAt === undefined) return;
            void repo.applyTemplateTracked(tpl.id, data.day, mealType, Number(templateScale), eatenAt).then((ids) => {
              setStatus(t("nutrition.add.templateAdded", { name: tpl.name }));
              if (ids.length > 0) confirmWithUndo(t("nutrition.add.templateAdded", { name: tpl.name }), ids);
              onSaved();
            });
          }}
          onRename={async (tpl, next) => {
            const saved = await repo.renameTemplate(tpl.id, next);
            if (saved !== "") {
              setStatus(t("nutrition.add.templateRenamed", { name: saved }));
              onSaved();
            }
            return saved;
          }}
          onRemove={(tpl) =>
            void repo.removeTemplate(tpl.id).then(() => {
              setStatus(t("nutrition.add.templateRemoved", { name: tpl.name }));
              onSaved();
            })
          }
        />
      ) : null}


      {source === "quick" ? (
        <QuickMealStep
          quick={quick}
          errors={{
            kcal: bad(quick.kcal, 0, 10000, true),
            protein: bad(quick.protein, 0, 1000),
            carbs: bad(quick.carbs, 0, 1000),
            fat: bad(quick.fat, 0, 1000),
          }}
          saving={saving}
          onChange={setQuick}
          onSubmit={() => void submit()}
        />
      ) : null}

      {saveFailed && source !== "line" && source !== "plate" && source !== "usual" ? (
        <AppText tone="bad" accessibilityLiveRegion="polite">
          {t("common.saveError")}
        </AppText>
      ) : null}

      {favFailed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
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
        findLocal={(code) => repo.foodByBarcode(code)}
        onPickLocal={pickFood}
        onCreate={async (values) => {
          const saved = await repo.addFood(values);
          setStatus(t("nutrition.barcode.saved", { name: saved.name }));
          onSaved();
          pickFood(saved);
        }}
      />
    </Card>
  );
}
