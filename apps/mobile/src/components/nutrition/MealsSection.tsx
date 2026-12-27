// Posiłki dnia na telefonie: pory z oceną 1–10, edycja i usuwanie wpisów, kopiowanie z wczoraj, zapis pory jako szablonu.

import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import { approxDuration } from "@wydolni/core/time";
import { mealTimeline } from "@wydolni/core/meal-timeline";
import { mealRowTitle } from "@wydolni/core/meal-time";
import { trainingTimeline } from "@wydolni/core/training-meals";
import { editedNumber } from "@wydolni/core/form-dirty";
import { mealTimeInputOf, mealTimeToIso, parseMealTime } from "@wydolni/core/eating-window";
import { addDays, localDay, mealDayChoices, parseMealDay } from "@wydolni/core/local-day";
import { mealBalanceNotes } from "@wydolni/core/meal-score";
import { type AmountUnit, amountUnits, rescaleMealValues } from "@wydolni/core/meals";
import { MEAL_TYPES, mealToItem, type Food, type Meal, type MealType, type NutritionRepo } from "@wydolni/data/nutrition";
import { foodEntry, type MealGroup } from "@wydolni/data/nutrition-day";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { attempt } from "@wydolni/data/attempt";
import { Button, type ButtonHost } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { useFieldChain } from "@/components/ui/keyboard";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import type { TrainingMeals } from "@wydolni/data/training-meals";
import { CopyFromDay } from "./CopyFromDay";
import { MealTimeQuick } from "./MealTimeQuick";
import { TimelineSession } from "./TrainingMeals";
import { Disclosure } from "@/components/ui/Disclosure";
import { Chips, Row, fmt, readNumber } from "./parts";

const UNITS: readonly string[] = ["g", "serving", "piece"];

function amountText(m: Meal): string | undefined {
  const grams = m.grams !== null ? t("nutrition.grams", { value: fmt(m.grams, 0) }) : null;
  const count =
    m.servings !== null && m.amount_unit === "piece"
      ? t("nutrition.meals.pieces", { value: fmt(m.servings, 2) })
      : m.servings !== null && (m.amount_unit === "serving" || m.recipe_id)
        ? t("nutrition.meals.servings", { value: fmt(m.servings, 2) })
        : null;
  return [count, grams].filter(Boolean).join(" · ") || undefined;
}

/** Text of a field opened with a stored number (rounded for reading; see `editedNumber`). */
const fieldText = (value: number | null, digits = 1) => (value === null ? "" : fmt(value, digits).replace(/\s/g, ""));

/** Edycja wpisu: z produktu — ilość (przeliczenie z produktu); z przepisu — liczba porcji (makro przeliczone proporcjonalnie); inaczej nazwa, kcal i makro. */
function MealEdit({ meal, foods, repo, onDone }: { meal: Meal; foods: Food[]; repo: NutritionRepo; onDone: () => void }) {
  const food = meal.food_id ? (foods.find((f) => f.id === meal.food_id) ?? null) : null;
  const initialUnit: AmountUnit = meal.amount_unit && UNITS.includes(meal.amount_unit) ? (meal.amount_unit as AmountUnit) : "g";
  const [mealType, setMealType] = useState<MealType>(meal.meal_type);
  const [unit, setUnit] = useState<AmountUnit>(initialUnit);
  const [shown] = useState(() => ({
    amount: (initialUnit === "g" ? fmt(meal.grams ?? 100) : fmt(meal.servings ?? 100, 2)).replace(/\s/g, ""),
    kcal: fieldText(meal.kcal ?? 0, 0),
    protein: fieldText(meal.protein_g),
    carbs: fieldText(meal.carbs_g),
    fat: fieldText(meal.fat_g),
    servings: fieldText(meal.servings ?? 1, 2),
  }));
  const [amount, setAmount] = useState(shown.amount);
  const [name, setName] = useState(meal.name);
  const [kcal, setKcal] = useState(shown.kcal);
  const [protein, setProtein] = useState(shown.protein);
  const [carbs, setCarbs] = useState(shown.carbs);
  const [fat, setFat] = useState(shown.fat);
  const [servingsText, setServingsText] = useState(shown.servings);
  const [dayText, setDayText] = useState(meal.day);
  const initialTime = mealTimeInputOf(meal.day, meal.eaten_at);
  const [timeText, setTimeText] = useState(initialTime);
  const [tried, setTried] = useState(false);
  const day = parseMealDay(dayText);
  const isRecipe = !food && meal.recipe_id !== null;
  const sv = readNumber(servingsText, 0.1, 50);
  const p = readNumber(protein, 0, 1000);
  const c = readNumber(carbs, 0, 1000);
  const fa = readNumber(fat, 0, 1000);
  const [failed, setFailed] = useState(false);
  const a = readNumber(amount, 0.1, 5000);
  // Same rule as the web form: amount and values stay as saved until the user changes the amount.
  const sameAmount = food ? unit === initialUnit && amount === shown.amount : servingsText === shown.servings;
  const k = readNumber(kcal, 0, 10000);
  const entry = food && a !== null && !Number.isNaN(a) ? foodEntry(food, a, unit) : null;
  const units = food ? amountUnits({ servingG: food.serving_g, pieceG: food.piece_g }) : [];

  async function save() {
    setTried(true);
    if (!day || !parseMealTime(timeText).ok) return;
    // Untouched time on the same day keeps the stored value (it may be after midnight, which the field cannot show).
    const eaten_at = timeText === initialTime && day === meal.day ? undefined : mealTimeToIso(day, timeText);
    const base = { ...mealToItem(meal), day, meal_type: mealType, eaten_at };
    let write: () => Promise<unknown>;
    if (food) {
      if (!entry) return;
      write = () => repo.updateMeal(meal.id, sameAmount ? base : { ...base, name: food.name, ...entry });
    } else if (isRecipe) {
      if (sv === null || Number.isNaN(sv)) return;
      const scaled = rescaleMealValues({ kcal: meal.kcal, protein_g: meal.protein_g, carbs_g: meal.carbs_g, fat_g: meal.fat_g }, meal.servings, sv);
      write = () => repo.updateMeal(meal.id, sameAmount ? base : { ...base, servings: sv, amount_unit: "serving", ...scaled, kcal: scaled.kcal ?? 0 });
    } else {
      if (!name.trim() || k === null || Number.isNaN(k) || Number.isNaN(p) || Number.isNaN(c) || Number.isNaN(fa)) return;
      write = () =>
        repo.updateMeal(meal.id, {
          ...base,
          name,
          kcal: editedNumber(kcal, shown.kcal, k, meal.kcal) ?? 0,
          protein_g: editedNumber(protein, shown.protein, p, meal.protein_g),
          carbs_g: editedNumber(carbs, shown.carbs, c, meal.carbs_g),
          fat_g: editedNumber(fat, shown.fat, fa, meal.fat_g),
        });
    }
    const result = await attempt(write);
    // On failure the form stays open with the user's input.
    setFailed(!result.ok);
    if (result.ok) onDone();
  }

  // Android Return: name > kcal > protein > carbs > fat (custom meal); the single amount / servings field otherwise.
  const chain = useFieldChain(food || isRecipe ? 1 : 5, () => void save());

  return (
    <View style={{ gap: space.sm, paddingVertical: space.sm }}>
      <AppText variant="label">{t("nutrition.meals.editTitle")}</AppText>
      <Chips label={t("nutrition.add.mealType")} options={MEAL_TYPES.map((m) => ({ value: m, label: t(`nutrition.meals.types.${m}`) }))} value={mealType} onChange={setMealType} />
      <Chips
        label={t("nutrition.meals.day")}
        options={mealDayChoices(localDay()).map((choice) => ({ value: choice.day, label: t(`nutrition.meals.dayChoices.${choice.offset}`) }))}
        value={day}
        onChange={setDayText}
      />
      <Field
        label={t("nutrition.add.mealTime")}
        hint={t("nutrition.add.mealTimeHint")}
        value={timeText}
        onChangeText={setTimeText}
        placeholder={t("nutrition.add.mealTimePlaceholder")}
        keyboardType="numbers-and-punctuation"
        autoCapitalize="none"
        error={tried && !parseMealTime(timeText).ok ? t("nutrition.add.mealTimeInvalid") : undefined}
      />
      <Field
        label={t("nutrition.meals.day")}
        value={dayText}
        onChangeText={setDayText}
        autoCapitalize="none"
        error={tried && !day ? t("nutrition.meals.dayInvalid") : undefined}
      />
      {food ? (
        <>
          {units.length > 1 ? (
            <Chips
              label={t("nutrition.add.unit")}
              options={units.map((u) => ({ value: u, label: t(`nutrition.add.units.${u}`, { grams: fmt((u === "serving" ? food.serving_g : food.piece_g) ?? 0) }) }))}
              value={unit}
              onChange={(u) => {
                setUnit(u);
                setAmount(u === "g" ? "100" : "1");
              }}
            />
          ) : null}
          <Field
            label={t("nutrition.add.amount")}
            keyboardType="decimal-pad"
            numeric
            value={amount}
            onChangeText={setAmount}
            {...chain(0)}
            error={tried && !entry ? t("nutrition.errors.number") : undefined}
          />
          {entry ? <AppText variant="number">{t("nutrition.kcal", { value: fmt((sameAmount ? meal.kcal : entry.kcal) ?? 0, 0) })}</AppText> : null}
        </>
      ) : isRecipe ? (
        <Field
          label={t("nutrition.add.servings")}
          keyboardType="decimal-pad"
          numeric
          value={servingsText}
          onChangeText={setServingsText}
          {...chain(0)}
          error={tried && (sv === null || Number.isNaN(sv)) ? t("nutrition.errors.range", { min: 0.1, max: 50 }) : undefined}
        />
      ) : (
        <>
          <Field label={t("nutrition.add.name")} marker="required" value={name} onChangeText={setName} error={tried && !name.trim() ? t("nutrition.errors.required") : undefined} {...chain(0)} />
          <Field
            label={t("nutrition.add.kcal")}
            keyboardType="decimal-pad"
            numeric
            value={kcal}
            onChangeText={setKcal}
            {...chain(1)}
            error={tried && (k === null || Number.isNaN(k)) ? t("nutrition.errors.number") : undefined}
          />
          <Field label={t("nutrition.add.protein")} keyboardType="decimal-pad" numeric value={protein} onChangeText={setProtein} {...chain(2)} error={tried && Number.isNaN(p) ? t("nutrition.errors.range", { min: 0, max: 1000 }) : undefined} />
          <Field label={t("nutrition.add.carbs")} keyboardType="decimal-pad" numeric value={carbs} onChangeText={setCarbs} {...chain(3)} error={tried && Number.isNaN(c) ? t("nutrition.errors.range", { min: 0, max: 1000 }) : undefined} />
          <Field label={t("nutrition.add.fat")} keyboardType="decimal-pad" numeric value={fat} onChangeText={setFat} {...chain(4)} error={tried && Number.isNaN(fa) ? t("nutrition.errors.range", { min: 0, max: 1000 }) : undefined} />
        </>
      )}
      {failed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      <Button label={t("nutrition.meals.save")} onPress={() => void save()} />
      <Button label={t("nutrition.cancel")} variant="secondary" onPress={onDone} />
    </View>
  );
}

export function MealsSection({ day, groups, windows, foods, repo, onSaved, onRemove }: { day: string; groups: MealGroup[]; windows: TrainingMeals["windows"]; foods: Food[]; repo: NutritionRepo; onSaved: () => void; onRemove: (meal: Meal) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [copyWhat, setCopyWhat] = useState<"all" | MealType>("all");
  const [templateFor, setTemplateFor] = useState<MealType | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [view, setView] = useState<"list" | "timeline">("list");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  // "Dodaj godzinę" on the timeline: the meal whose inline field is open; Cancel returns the screen reader to its button.
  const [timing, setTiming] = useState<string | null>(null);
  const addTimeButtons = useRef(new Map<string, ButtonHost>());
  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    const host = focusAfter.current === null ? undefined : addTimeButtons.current.get(focusAfter.current);
    if (timing !== null || !host) return;
    focusAfter.current = null;
    AccessibilityInfo.sendAccessibilityEvent(host, "focus");
  }, [timing]);

  async function copyAcross(direction: "fromYesterday" | "toTomorrow") {
    const [fromDay, toDay] = direction === "fromYesterday" ? [addDays(day, -1), day] : [day, addDays(day, 1)];
    const ids = await repo.copyMealsTracked(fromDay, toDay, { fromType: copyWhat === "all" ? null : copyWhat });
    finishCopy(ids, direction === "fromYesterday" ? tp("nutrition.meals.copied", ids.length) : tp("nutrition.meals.copiedTo", ids.length, { day: toDay }));
  }

  function finishCopy(ids: string[], done: string) {
    setStatus(ids.length > 0 ? done : t("nutrition.meals.copyNothing"));
    if (ids.length > 0) {
      toast.show({
        message: done,
        undoLabel: t("common.undo"),
        onUndo: () =>
          void repo
            .removeMeals(ids)
            .then(() => {
              setStatus(null);
              onSaved();
            })
            .catch(() => setError(t("common.undoError"))),
      });
    }
    onSaved();
  }

  async function saveTemplate(group: MealGroup) {
    const name = templateName.trim() || t(`nutrition.meals.types.${group.type}`);
    const result = await attempt(() => repo.saveTemplate(name, group.type, group.meals.map(mealToItem)));
    if (!result.ok) {
      setError(t("common.saveError"));
      return;
    }
    setError(null);
    setTemplateFor(null);
    setStatus(t("nutrition.meals.templateSaved", { name }));
    onSaved();
  }

  /** One meal row (the edit form while editing); the time leads the name in the list, the timeline already shows it. */
  function renderMeal(m: Meal, where: "list" | "timeline") {
    return editing === m.id ? (
      <MealEdit
        key={m.id}
        meal={m}
        foods={foods}
        repo={repo}
        onDone={() => {
          setEditing(null);
          onSaved();
        }}
      />
    ) : (
      <Row
        key={m.id}
        title={where === "list" ? mealRowTitle(m) : m.name}
        detail={amountText(m)}
        value={t("nutrition.kcal", { value: fmt(m.kcal ?? 0, 0) })}
        onEdit={() => setEditing(m.id)}
        editLabel={t("nutrition.meals.edit", { name: m.name })}
        removeLabel={t("nutrition.removeItem", { name: m.name })}
        onRemove={() => onRemove(m)}
      />
    );
  }

  /** Under a row in "Bez godziny": the button, or the open field. */
  function renderAddTime(m: Meal) {
    if (editing === m.id) return null;
    if (timing === m.id) {
      return (
        <MealTimeQuick
          meal={m}
          repo={repo}
          onCancel={() => {
            focusAfter.current = m.id;
            setTiming(null);
          }}
          onSaved={(time) => {
            setTiming(null);
            setStatus(t("nutrition.meals.timeline.timeAdded", { name: m.name, time }));
            onSaved();
          }}
        />
      );
    }
    return (
      <Button
        ref={(host: ButtonHost | null) => {
          if (host) addTimeButtons.current.set(m.id, host);
          else addTimeButtons.current.delete(m.id);
        }}
        label={t("nutrition.meals.timeline.addTime")}
        accessibilityLabel={t("nutrition.meals.timeline.addTimeFor", { name: m.name })}
        variant="secondary"
        onPress={() => setTiming(m.id)}
        style={{ alignSelf: "flex-start" }}
      />
    );
  }

  // Timeline: every meal of the day in type order (so untimed ones keep it), grouped by the time eaten. Kept in memory only.
  const timeline = useMemo(() => mealTimeline(groups.flatMap((g) => g.meals)), [groups]);

  return (
    <Card>
      <AppText variant="title">{t("nutrition.meals.title")}</AppText>
      {groups.length === 0 ? (
        <View style={{ gap: space.sm }}>
          <AppText tone="muted">{t("nutrition.meals.empty")}</AppText>
          <Button label={t("nutrition.meals.copyFromYesterday")} variant="secondary" onPress={() => void copyAcross("fromYesterday")} />
        </View>
      ) : null}
      {groups.length > 0 ? (
        <Segmented
          label={t("nutrition.meals.view.label")}
          value={view}
          onChange={setView}
          options={[
            { value: "list", label: t("nutrition.meals.view.list") },
            { value: "timeline", label: t("nutrition.meals.view.timeline") },
          ]}
        />
      ) : null}
      {view === "timeline" && groups.length > 0 ? (
        <View style={{ gap: space.md }}>
          {trainingTimeline(day, timeline, windows).map((item) => {
            if (item.kind === "session") return <TimelineSession key={`session-${item.window.startMin}`} window={item.window} timed={timeline.blocks.length > 0} />;
            const b = item.block;
            const gap = b.gapBeforeMinutes === null ? null : approxDuration(b.gapBeforeMinutes * 60, 1);
            return (
              <View key={b.minutes} style={{ gap: space.xs }}>
                {gap ? (
                  <AppText variant="caption" tone={b.longGapBefore ? "ink" : "muted"}>
                    {t(item.sessionBefore ? "nutrition.meals.timeline.gapMeals" : "nutrition.meals.timeline.gap", { duration: gap.hours === 0 ? t("plan.week.minutes", { min: gap.minutes }) : gap.minutes === 0 ? t("plan.week.hours", { h: gap.hours }) : t("plan.week.hoursMinutes", { h: gap.hours, min: gap.minutes }) })}
                  </AppText>
                ) : null}
                <View accessibilityRole="header" accessibilityLabel={t("nutrition.meals.timeline.blockLabel", { time: b.time })} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <AppText variant="label" style={{ flex: 1 }}>
                    {item.afterTraining ? `${b.time} · ${t("nutrition.meals.timeline.afterTraining")}` : b.time}
                  </AppText>
                  <AppText variant="number" tone="muted" numberOfLines={1} adjustsFontSizeToFit>
                    {t("nutrition.kcal", { value: fmt(b.totals.kcal, 0) })}
                  </AppText>
                </View>
                <AppText variant="caption" tone="muted">
                  {t("nutrition.macroLine", { protein: fmt(b.totals.proteinG), carbs: fmt(b.totals.carbsG), fat: fmt(b.totals.fatG) })}
                </AppText>
                {b.meals.map((m) => renderMeal(m, "timeline"))}
              </View>
            );
          })}
          {timeline.untimed.length > 0 ? (
            <View style={{ gap: space.xs }}>
              <AppText variant="label" accessibilityRole="header">
                {t("nutrition.meals.timeline.untimed")}
              </AppText>
              {timeline.untimed.map((m) => (
                <View key={m.id}>
                  {renderMeal(m, "timeline")}
                  {renderAddTime(m)}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {view === "list" ? groups.map((g) => {
        const reasons = mealBalanceNotes(g.score);
        return (
          <View key={g.type} style={{ gap: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <AppText variant="label" style={{ flex: 1 }}>
                {t(`nutrition.meals.types.${g.type}`)}
              </AppText>
              <AppText variant="number" tone="muted" numberOfLines={1} adjustsFontSizeToFit>
                {t("nutrition.kcal", { value: fmt(g.totals.kcal, 0) })}
              </AppText>
            </View>
            {reasons.length > 0 ? (
              <AppText variant="caption" tone="muted">
                {reasons.map((code) => t(`nutrition.quality.reasons.${code}`)).join(" · ")}
              </AppText>
            ) : null}
            {g.meals.map((m) => renderMeal(m, "list"))}
            {templateFor === g.type ? (
              <View style={{ gap: space.sm }}>
                <Field label={t("nutrition.meals.templateName")} value={templateName} placeholder={t(`nutrition.meals.types.${g.type}`)} onChangeText={setTemplateName} />
                <Button label={t("nutrition.meals.saveTemplate")} variant="secondary" onPress={() => void saveTemplate(g)} />
                <Button label={t("nutrition.cancel")} variant="ghost" onPress={() => setTemplateFor(null)} />
              </View>
            ) : (
              <Button
                label={t("nutrition.meals.saveTemplate")}
                variant="ghost"
                accessibilityLabel={t("nutrition.meals.saveTemplateFor", { meal: t(`nutrition.meals.types.${g.type}`) })}
                onPress={() => {
                  setTemplateName("");
                  setTemplateFor(g.type);
                }}
              />
            )}
          </View>
        );
      }) : null}
      <Disclosure label={t("nutrition.meals.copyMore")}>
        <Chips
          label={t("nutrition.meals.copyWhat")}
          options={[{ value: "all" as const, label: t("nutrition.meals.copyAll") }, ...MEAL_TYPES.map((m) => ({ value: m, label: t(`nutrition.meals.types.${m}`) }))]}
          value={copyWhat}
          onChange={setCopyWhat}
        />
        <Button label={t("nutrition.meals.copyFromYesterday")} variant="secondary" onPress={() => void copyAcross("fromYesterday")} />
        <Button label={t("nutrition.meals.copyToTomorrow")} variant="secondary" onPress={() => void copyAcross("toTomorrow")} />
        <CopyFromDay day={day} repo={repo} what={copyWhat} onCopied={(ids) => finishCopy(ids, tp("nutrition.meals.copied", ids.length))} />
      </Disclosure>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {status ? (
        <AppText accessibilityLiveRegion="polite">{status}</AppText>
      ) : null}
    </Card>
  );
}
