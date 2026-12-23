"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { warsawHour } from "@wydolni/core/activity-model";
import { mealTimeToIso, parseMealTime } from "@wydolni/core/eating-window";
import { TEMPLATE_SCALE_STEPS, scaleTemplateItems, templateTotals } from "@wydolni/core/meal-template";
import { mealTimeFieldState, usualMealTime } from "@wydolni/core/meal-time";
import { learnedMealTypeForHour, type MealTimeSample } from "@wydolni/core/meal-type-habits";
import { scaleFood, scaleNutrients, toMealValues } from "@wydolni/core/meals";
import type { OffFood } from "@wydolni/core/off";
import { fitsOwnFoods, type FoodLogEntry } from "@wydolni/core/food-log";
import { MEAL_TYPES, parseTemplateItems, type Food, type MealType } from "@wydolni/data/nutrition";
import { portionChips, portionGramsFor, rangeFor } from "@wydolni/core/personal-portions";
import { foodEntry, offToFoodInput } from "@wydolni/data/nutrition-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { useAiStatus } from "@/lib/ai-status";
import { AmountFields, entryNutrients, errorText, Preview, useAmount } from "./entry";
import { FoodPicker } from "./FoodPicker";
import { LineMealPanel } from "./LineMealPanel";
import { PlateMealPanel } from "./PlateMealPanel";
import { checkNumber, fmt, toField, type NumberCheck } from "./format";
import { type DayData, type Repos, foodLabel, recipeServing } from "./model";
import { OffAttribution } from "./OffSearch";
import { EditIcon, Kcal, RemoveIcon, Segmented, Select, SmallButton } from "./ui";
import { Notice } from "@/components/ui/Notice";
import { useSave } from "@/components/ui/useSave";
import { formatDecimalTrim } from "@wydolni/core/calculators";

// Only with the assistant switched on, so the screen does not carry its code for everyone.
const AiMealPanel = dynamic(() => import("./AiMealPanel").then((m) => m.AiMealPanel), { ssr: false });

type Source = "ai" | "search" | "line" | "plate" | "templates" | "recipe" | "quick";
const SOURCES: readonly Source[] = ["search", "line", "plate", "templates", "recipe", "quick"];
/** „Opis lub zdjęcie” tylko gdy asystent AI jest włączony dla tego konta (na razie właściciel). */
const SOURCES_WITH_AI: readonly Source[] = ["ai", ...SOURCES];

type Props = { data: DayData; repos: Repos; remaining?: { kcal: number; proteinG: number } | null; focusRequest?: number; onClose: () => void; onSaved: () => void };

/** Grupa posiłku wg pory dnia w Europe/Warsaw (do zmiany w formularzu). */
function defaultMealType(samples: readonly MealTimeSample<MealType>[] = []): MealType {
  return learnedMealTypeForHour(warsawHour(new Date()) ?? 12, samples);
}

type Picked = { kind: "food"; food: Food } | { kind: "off"; food: OffFood } | null;

export function AddMealForm({ data, repos, remaining = null, focusRequest = 0, onClose, onSaved }: Props) {
  const [mealType, setMealType] = useState<MealType>(() => defaultMealType());
  const [typeTouched, setTypeTouched] = useState(false);
  // "Godzina": null = not touched (now for today, the usual time of the type for another day), "" = "Bez godziny".
  const [timeEdit, setTimeEdit] = useState<string | null>(null);
  const [samples, setSamples] = useState<readonly MealTimeSample<MealType>[]>([]);
  const timeState = () => mealTimeFieldState({ day: data.day, edited: timeEdit, usual: usualMealTime(samples, mealType) });
  const time = timeState();
  const isToday = mealTimeFieldState({ day: data.day, edited: null }).source === "now";
  /** Eating time at the moment of saving (an untouched field on today means "now", not when the form was opened). */
  const eatenAt = () => mealTimeToIso(data.day, timeState().text);
  const [templateScale, setTemplateScale] = useState(1);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const aiEnabled = useAiStatus().status.enabled;
  const [source, setSource] = useState<Source>("search");
  const [picked, setPicked] = useState<Picked>(null);
  const [recipeId, setRecipeId] = useState("");
  const [servingsText, setServingsText] = useState("1");
  const [offGramsText, setOffGramsText] = useState("100");
  const [quick, setQuick] = useState({ name: "", kcal: "", protein: "", carbs: "", fat: "" });
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  // Keyboard flow: after a save (or Escape) focus goes back to the search field so the next item can be typed at once.
  const searchRef = useRef<HTMLInputElement>(null);
  const refocusSearch = useRef(false);
  useEffect(() => {
    if (picked === null && refocusSearch.current) {
      refocusSearch.current = false;
      searchRef.current?.focus();
    }
  }, [picked]);

  // Opened from a link, a quick-log chip or the shortcut (`?focus=meal`): the search field is ready to type in.
  useEffect(() => {
    if (focusRequest > 0) searchRef.current?.focus();
  }, [focusRequest]);

  // Default type learned from the user's own last 30 days; never overrides a choice made in the form.
  useEffect(() => {
    let active = true;
    void repos.nutrition.mealTimeSamples(data.day).then((loaded) => {
      if (!active) return;
      setSamples(loaded);
      if (!typeTouched) setMealType(defaultMealType(loaded));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per opened form/day
  }, [repos.nutrition, data.day]);

  const [log, setLog] = useState<FoodLogEntry[]>([]);
  useEffect(() => {
    let active = true;
    void repos.nutrition.copyLog(data.day).then((entries) => active && setLog(entries));
    return () => {
      active = false;
    };
  }, [repos, data.day]);
  // Usual foods (own entries only, a plain count threshold in core) that fit what is left of today.
  const fits = useMemo(() => {
    if (!remaining) return [];
    return fitsOwnFoods(log, remaining, { today: data.day, mealType }, new Set(data.foods.map((f) => f.id)));
  }, [log, remaining, data.day, data.foods, mealType]);

  const food = picked?.kind === "food" ? picked.food : null;
  const amount = useAmount(food);
  const usualRange = food ? rangeFor(data.portions, food.id, "g") : undefined;
  const usualChips = food ? portionChips(data.portions, food.id, "g") : [];
  const servings = checkNumber(servingsText, 0.1, 50, true);
  const offGrams = checkNumber(offGramsText, 1, 5000, true);
  const recipe = data.recipes.find((r) => r.id === recipeId) ?? null;
  const quickChecks = {
    kcal: checkNumber(quick.kcal, 0, 10000, true),
    protein: checkNumber(quick.protein, 0, 1000),
    carbs: checkNumber(quick.carbs, 0, 1000),
    fat: checkNumber(quick.fat, 0, 1000),
  };

  const offPreview =
    picked?.kind === "off" && offGrams.value !== null
      ? scaleFood({ kcal: picked.food.kcal, proteinG: picked.food.proteinG, carbsG: picked.food.carbsG, fatG: picked.food.fatG }, offGrams.value)
      : null;
  const recipePreview = recipe && servings.value !== null ? scaleNutrients(recipeServing(recipe, data.foods).perServing, servings.value) : null;

  function done(name: string, kcal: number) {
    setStatus(t("nutrition.add.addedKcal", { name, kcal: fmt(kcal, 0) }));
    setSubmitted(false);
    refocusSearch.current = true;
    setPicked(null);
    amount.reset();
    setRecipeId("");
    setQuick({ name: "", kcal: "", protein: "", carbs: "", fat: "" });
    onSaved();
  }

  // One write at a time: a double submit adds one meal; a failed write keeps the typed values and shows an error.
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const { busy: saving, error: saveFailed, run: runSave } = useSave();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    setStatus(null);
    await runSave(persist);
  }

  async function persist() {
    const day = data.day;
    if (!parseMealTime(timeState().text).ok) return;
    const eaten_at = eatenAt();
    // Panel „Opis lub zdjęcie” zapisuje sam (po zatwierdzeniu listy); Enter w jego polach nie dodaje posiłku.
    if (source === "ai" || source === "line" || source === "plate") return;
    if (source === "search") {
      if (picked?.kind === "food") {
        if (!amount.entry) return;
        await repos.nutrition.addMeal({ day, meal_type: mealType, eaten_at, name: picked.food.name, ...amount.entry });
        done(picked.food.name, amount.entry.kcal);
      } else if (picked?.kind === "off") {
        if (offGrams.value === null) return;
        const saved = await repos.nutrition.addFood(offToFoodInput(picked.food));
        const entry = foodEntry(saved, offGrams.value, "g");
        if (!entry) return;
        await repos.nutrition.addMeal({ day, meal_type: mealType, eaten_at, name: saved.name, ...entry });
        done(saved.name, entry.kcal);
      }
    } else if (source === "recipe") {
      if (!recipe || !recipePreview || servings.value === null) return;
      await repos.nutrition.addMeal({
        day,
        meal_type: mealType,
        eaten_at,
        name: recipe.name,
        recipe_id: recipe.id,
        servings: servings.value,
        amount_unit: "serving",
        ...toMealValues(recipePreview),
        kcal: recipePreview.kcal,
      });
      done(recipe.name, recipePreview.kcal);
    } else if (source === "quick") {
      if (Object.values(quickChecks).some((c) => c.error)) return;
      const name = quick.name.trim() || t("nutrition.add.quickDefaultName");
      await repos.nutrition.addMeal({
        day,
        meal_type: mealType,
        eaten_at,
        name,
        kcal: quickChecks.kcal.value ?? 0,
        protein_g: quickChecks.protein.value,
        carbs_g: quickChecks.carbs.value,
        fat_g: quickChecks.fat.value,
      });
      done(name, quickChecks.kcal.value ?? 0);
    }
  }

  async function applyTemplate(id: string, name: string) {
    if (!(await runSave(() => repos.nutrition.applyTemplate(id, data.day, mealType, templateScale, eatenAt())))) return;
    setStatus(t("nutrition.add.templateAdded", { name }));
    onSaved();
  }

  async function renameTemplate(id: string) {
    let saved = "";
    const ok = await runSave(async () => {
      saved = await repos.nutrition.renameTemplate(id, renameValue);
    });
    if (!ok || saved === "") return;
    setRenaming(null);
    setStatus(t("nutrition.add.templateRenamed", { name: saved }));
    onSaved();
  }

  async function removeTemplate(id: string) {
    setRemoving(null);
    if (await runSave(() => repos.nutrition.removeTemplate(id))) onSaved();
  }

  const show = (check: NumberCheck, min: number, max: number) => (submitted ? errorText(check, min, max) : undefined);
  /** Escape drops the picked food and returns to the search field (only while a food is selected). */
  function onFormKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Escape" || source !== "search" || picked === null || e.defaultPrevented) return;
    e.preventDefault();
    refocusSearch.current = true;
    setPicked(null);
    amount.reset();
  }
  const canSubmit = source === "recipe" || source === "quick" || (source === "search" && picked !== null);

  return (
    <form onSubmit={(e) => void submit(e)} onKeyDown={onFormKeyDown} className="flex flex-col gap-4 rounded-control border border-line p-4" aria-label={t("nutrition.add.title")} noValidate>
      <Select
        label={t("nutrition.add.mealType")}
        value={mealType}
        onChange={(e) => {
          setTypeTouched(true);
          setMealType(e.target.value as MealType);
        }}
        className="max-w-xs"
      >
        {MEAL_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(`nutrition.meals.types.${type}`)}
          </option>
        ))}
      </Select>
      <div className="flex max-w-xs flex-col gap-2">
        <Field
          label={t("nutrition.add.mealTime")}
          hint={t(time.source === "usual" ? "nutrition.add.mealTimeUsual" : "nutrition.add.mealTimeHint")}
          type="time"
          value={time.text}
          onChange={(e) => setTimeEdit(e.target.value)}
          error={submitted && !parseMealTime(time.text).ok ? t("nutrition.add.mealTimeInvalid") : undefined}
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("nutrition.add.mealTimeShortcuts")}>
          {isToday ? (
            <Button variant="secondary" size="sm" onClick={() => setTimeEdit(null)} aria-pressed={time.source === "now"}>
              {t("nutrition.add.mealTimeNow")}
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={() => setTimeEdit("")} aria-pressed={time.text === ""}>
            {t("nutrition.add.mealTimeNone")}
          </Button>
        </div>
      </div>

      <Segmented
        label={t("nutrition.add.source")}
        options={(aiEnabled ? SOURCES_WITH_AI : SOURCES).map((s) => ({ value: s, label: t(`nutrition.add.sources.${s}`) }))}
        value={source}
        onChange={(s) => {
          setSource(s);
          setSubmitted(false);
          setStatus(null);
        }}
      />

      {source === "ai" && aiEnabled ? (
        <ConsentGate purpose="ai_features">
          <AiMealPanel data={data} repos={repos} mealType={mealType} eatenAt={eatenAt} onSaved={onSaved} />
        </ConsentGate>
      ) : null}

      {source === "line" ? <LineMealPanel data={data} repos={repos} mealType={mealType} eatenAt={eatenAt} onSaved={onSaved} /> : null}

      {source === "plate" ? <PlateMealPanel data={data} repos={repos} mealType={mealType} eatenAt={eatenAt} onSaved={onSaved} /> : null}

      {source === "search" ? (
        picked ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col">
                <span className="text-sm text-muted">{t("nutrition.off.picked")}</span>
                <span className="text-md font-semibold text-ink">{foodLabel(picked.food)}</span>
                <span className="font-numeric text-sm text-muted">
                  {t("nutrition.off.per100", { kcal: fmt(picked.kind === "food" ? picked.food.kcal_per_100g : picked.food.kcal, 0) })}
                </span>
                {picked.kind === "off" ? <OffAttribution code={picked.food.code} /> : picked.food.off_code ? <OffAttribution code={picked.food.off_code} /> : null}
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  refocusSearch.current = true;
                  setPicked(null);
                  amount.reset();
                }}
              >
                {t("nutrition.off.change")}
              </Button>
            </div>
            {picked.kind === "food" ? (
              <>
                <AmountFields food={picked.food} amount={amount} showErrors={submitted} />
                {usualChips.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-sm text-muted">{t("nutrition.add.usualChipsLabel")}</span>
                    <div className="flex flex-wrap gap-2" role="group" aria-label={t("nutrition.add.usualChipsLabel")}>
                      {usualChips.map((g) => (
                        <Button
                          key={g}
                          variant="secondary"
                          aria-pressed={amount.unit === "g" && amount.check.value === g}
                          onClick={() => {
                            amount.setUnit("g");
                            amount.setAmountText(toField(g));
                          }}
                        >
                          {t("nutrition.add.usualChip", { grams: g })}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}
                {usualChips.length === 0 && usualRange && usualRange.low < usualRange.high ? (
                  <p className="text-sm text-muted">
                    {t("nutrition.add.usualPortion", { low: usualRange.low, high: usualRange.high })}
                  </p>
                ) : null}
                {amount.entry ? <Preview n={entryNutrients(amount.entry)} grams={amount.unit === "g" ? null : amount.entry.grams} /> : null}
              </>
            ) : (
              <>
                <Field
                  label={t("nutrition.add.grams")}
                  inputMode="decimal"
                  numeric
                  value={offGramsText}
                  onChange={(e) => setOffGramsText(e.target.value)}
                  error={show(offGrams, 1, 5000)}
                  className="max-w-xs"
                />
                {offPreview ? <Preview n={offPreview} /> : null}
              </>
            )}
          </div>
        ) : (
          <>
          {fits.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted">{t("nutrition.add.fitsTitle")}</span>
              <div className="flex flex-wrap gap-2">
                {fits.map((i) => (
                  <Button
                    key={i.key}
                    variant="secondary"
                    onClick={() => {
                      const f = data.foods.find((x) => x.id === i.foodId);
                      if (!f) return;
                      setPicked({ kind: "food", food: f });
                      amount.setUnit("g");
                      amount.setAmountText(toField(i.grams ?? 0));
                      setStatus(null);
                    }}
                  >
                    {t("nutrition.add.fitsChip", { name: i.name, grams: i.grams ?? 0, kcal: i.kcal })}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <FoodPicker
            data={data}
            repos={repos}
            mealType={mealType}
            searchRef={searchRef}
            onPickFood={(f) => {
              setPicked({ kind: "food", food: f });
              // The user's own usual amount (needs enough logged meals); otherwise the default as before.
              const usual = portionGramsFor(data.portions, f.id, "g", 0);
              if (usual.personal) {
                amount.setUnit("g");
                amount.setAmountText(toField(usual.grams));
              }
              setStatus(null);
            }}
            onPickOff={(f) => {
              setPicked({ kind: "off", food: f });
              setStatus(null);
            }}
            onFavoriteChanged={onSaved}
          />
          </>
        )
      ) : null}

      {source === "templates" ? (
        data.templates.length === 0 ? (
          <Notice>{t("nutrition.add.noTemplates")}</Notice>
        ) : (
          <>
            <Select label={t("nutrition.add.templateScale")} value={String(templateScale)} onChange={(e) => setTemplateScale(Number(e.target.value))} className="max-w-48">
              {TEMPLATE_SCALE_STEPS.map((step) => (
                <option key={step} value={step}>
                  {t("nutrition.add.templateScaleOption", { factor: formatDecimalTrim(step, 2) })}
                </option>
              ))}
            </Select>
            <ul className="flex flex-col">
              {data.templates.map((tpl) => {
                const items = scaleTemplateItems(parseTemplateItems(tpl.items), templateScale);
                const kcal = templateTotals(items).kcal;
                return (
                  <li key={tpl.id} className="flex flex-wrap items-center gap-2 border-b border-line py-2 last:border-b-0">
                    {renaming === tpl.id ? (
                      <form
                        className="flex min-w-0 flex-1 flex-wrap items-end gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void renameTemplate(tpl.id);
                        }}
                      >
                        <Field label={t("nutrition.meals.templateName")} value={renameValue} onChange={(e) => setRenameValue(e.target.value)} className="min-w-0 flex-1 basis-40" />
                        <Button type="submit" variant="secondary" disabled={!renameValue.trim()}>
                          {t("nutrition.add.renameSave")}
                        </Button>
                        <Button variant="ghost" onClick={() => setRenaming(null)}>
                          {t("nutrition.cancel")}
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-md text-ink">{tpl.name}</span>
                          <span className="font-numeric text-sm text-muted">{t("nutrition.add.templateLine", { count: items.length, kcal: fmt(kcal, 0) })}</span>
                        </div>
                        <Button variant="secondary" onClick={() => void applyTemplate(tpl.id, tpl.name)} aria-label={t("nutrition.add.addTemplateItem", { name: tpl.name })}>
                          {t("nutrition.add.addTemplate")}
                        </Button>
                        <SmallButton
                          onClick={() => {
                            setRenaming(tpl.id);
                            setRenameValue(tpl.name);
                          }}
                          aria-label={t("nutrition.add.renameTemplate", { name: tpl.name })}
                        >
                          <EditIcon />
                        </SmallButton>
                        <SmallButton onClick={() => setRemoving({ id: tpl.id, name: tpl.name })} aria-label={t("nutrition.add.removeTemplate", { name: tpl.name })}>
                          <RemoveIcon />
                        </SmallButton>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )
      ) : null}

      {source === "recipe" ? (
        data.recipes.length === 0 ? (
          <Notice>{t("nutrition.add.noRecipes")}</Notice>
        ) : (
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Select label={t("nutrition.add.recipe")} value={recipeId} onChange={(e) => setRecipeId(e.target.value)} error={submitted && !recipe ? t("nutrition.errors.pick") : undefined}>
              <option value="">{t("nutrition.add.choose")}</option>
              {data.recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
            <Field label={t("nutrition.add.servings")} inputMode="decimal" numeric value={servingsText} onChange={(e) => setServingsText(e.target.value)} error={show(servings, 0.1, 50)} />
            {recipePreview ? (
              <div className="sm:col-span-2">
                <Preview n={recipePreview} />
              </div>
            ) : null}
          </div>
        )
      ) : null}

      {source === "quick" ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">{t("nutrition.add.quickHint")}</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field
              label={t("nutrition.add.kcal")}
              inputMode="decimal"
              numeric
              value={quick.kcal}
              onChange={(e) => setQuick({ ...quick, kcal: e.target.value })}
              error={show(quickChecks.kcal, 0, 10000)}
              className="col-span-2 sm:col-span-1"
            />
            <Field label={t("nutrition.add.protein")} inputMode="decimal" numeric value={quick.protein} onChange={(e) => setQuick({ ...quick, protein: e.target.value })} error={show(quickChecks.protein, 0, 1000)} />
            <Field label={t("nutrition.add.carbs")} inputMode="decimal" numeric value={quick.carbs} onChange={(e) => setQuick({ ...quick, carbs: e.target.value })} error={show(quickChecks.carbs, 0, 1000)} />
            <Field label={t("nutrition.add.fat")} inputMode="decimal" numeric value={quick.fat} onChange={(e) => setQuick({ ...quick, fat: e.target.value })} error={show(quickChecks.fat, 0, 1000)} />
          </div>
          <Field label={t("nutrition.add.quickName")} value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} className="max-w-md" />
          {quickChecks.kcal.value !== null ? (
            <p className="text-md text-ink">
              <Kcal value={fmt(quickChecks.kcal.value, 0)} className="font-semibold" />
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Always mounted so screen readers announce each new message; visually hidden while empty. */}
      <p role="status" className={status ? "text-md text-ok" : "sr-only"}>
        {status}
      </p>

      <ConfirmDialog
        open={removing !== null}
        message={removing ? `${t("nutrition.add.removeTemplateTitle")} ${t("nutrition.add.removeTemplateConfirm", { name: removing.name })}` : ""}
        onConfirm={() => removing && void removeTemplate(removing.id)}
        onCancel={() => setRemoving(null)}
      />
      {saveFailed ? <Notice tone="bad">{t("common.saveError")}</Notice> : null}

      <div className="flex flex-wrap gap-3">
        {canSubmit ? <Button type="submit" disabled={saving}>{picked?.kind === "off" ? t("nutrition.off.addMeal") : t("nutrition.add.submit")}</Button> : null}
        <Button variant="secondary" onClick={onClose}>
          {t("nutrition.cancel")}
        </Button>
      </div>
    </form>
  );
}
