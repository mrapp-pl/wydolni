// Żywienie na telefonie: dzień z celem, posiłki (ocena, edycja, kopiowanie, szablony), dodanie posiłku (wyszukiwarka,
// ulubione, skaner kodów, szybkie kcal), jakość dnia, woda, eksport miesięczny i dane do wyliczeń.
// Liczenie wyłącznie przez @wydolni/core; dane w trybie lokalnym (AsyncStorage) przez @wydolni/data.

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { followToday } from "@wydolni/core/calendar";
import { addDays, isDay, localDay } from "@wydolni/core/local-day";
import { DAY_KINDS, carbsTargetLabel, dayBalance, dayExtrasTotals, mealTotals } from "@wydolni/core/meals";
import { WATER } from "@wydolni/core/water";
import { weightTrend } from "@wydolni/core/wellness";
import { createConsentsRepo } from "@wydolni/data/consents";
import { activeGoalEnergy, goalChangeOn } from "@wydolni/data/goal-energy";
import {
  createNutritionRepo,
  type Food,
  type Meal,
  type MealTemplate,
  type NutritionDay as NutritionDayRow,
  type NutritionSettings,
  type NutritionWeek,
  type ProfileBody,
} from "@wydolni/data/nutrition";
import { fuelHintForDay } from "@wydolni/data/fuel-hint";
import { recoveryMealForDay } from "@wydolni/data/recovery-meal-hint";
import { trainingMealsForDay } from "@wydolni/data/training-meals";
import { proteinSpreadOf } from "@wydolni/data/protein-spread";
import { dayQualityOf, mealGroups, resolveNutritionDay } from "@wydolni/data/nutrition-day";
import type { ActivityRow, PlanDayRow } from "@wydolni/data/plan";
import { createWellnessRepo, type WellnessDay } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";
import { BigNumber } from "@/components/ui/BigNumber";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { MacroBars } from "@/components/ui/MacroBars";
import { ProgressMeter } from "@/components/ui/ProgressMeter";
import { Stat } from "@/components/ui/Stat";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { useFieldChain } from "@/components/ui/keyboard";
import { QuickLogRow } from "@/components/ui/QuickLogRow";
import { RefreshStatus } from "@/components/ui/RefreshStatus";
import { useToast } from "@/components/ui/Toast";
import { usePendingDelete } from "@/lib/usePendingDelete";
import { useSwipeStep } from "@/lib/useSwipeStep";
import { PENDING_DELETE_MS, withoutPending } from "@wydolni/core/pending-delete";
import { Screen, type ScreenHandle } from "@/components/ui/Screen";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { gramsPerKg } from "@wydolni/core/nutrition-week";
import { settingsDeficitToKeep, settingsFormDraft } from "@wydolni/core/nutrition-settings-form";
import { TextLink } from "@/components/ui/TextLink";
import { useStorageNote, useWaterTargetEditable } from "@/lib/account";
import { store } from "@/lib/data";
import { strengthDayMinutes } from "@wydolni/data/strength-calendar";
import { useStrengthOn } from "@/lib/coaching";
import { useAppTheme } from "@/theme";
import type { PersonalPortion } from "@wydolni/core/personal-portions";
import { AddMeal, type AddMealRequest, type AddMealSource } from "./AddMeal";
import { MyFoods } from "./MyFoods";
import { WhyTargetSheet } from "./WhyTargetSheet";
import { ExportCard, ExtrasLine, QualityCard, WaterCard } from "./DayExtras";
import { MealsSection } from "./MealsSection";
import { PreSessionLine } from "./TrainingMeals";
import { CatchUpStrip } from "./CatchUpStrip";
import { RecoveryNoteLine } from "./RecoveryNoteLine";
import { WeekCard } from "./WeekCard";
import { WellnessDayCard } from "./WellnessDayCard";
import { Chips, Note, dayLabel, fmt, readNumber } from "./parts";

// Bramka zgody żywieniowej (art. 9) jest na ekranie `(tabs)/zywienie`. TODO(F2-2): stopka → HealthDisclaimer kind="nutrition".

interface Loaded {
  day: string;
  /** strength minutes of the day for the kcal target (null = strength module off) */
  strength: { minutes: number; source: "logged" | "planned" | "none" } | null;
  meals: Meal[];
  foods: Food[];
  recent: Food[];
  favorites: Set<string>;
  templates: MealTemplate[];
  /** usual portions per food, learned from the user's own logged meals */
  portions: PersonalPortion[];
  waterMl: number;
  waterRows: { day: string; ml: number }[];
  trainingDates: string[];
  settings: NutritionSettings | null;
  /** rok urodzenia i wzrost z profilu — mają pierwszeństwo przed wpisem lokalnym */
  profile: ProfileBody | null;
  nutritionDay: NutritionDayRow | null;
  planDays: PlanDayRow[] | null;
  activities: ActivityRow[] | null;
  wellness: WellnessDay[];
  /** health-data consent granted (gates the "Dane dnia" card) */
  health: boolean;
  /** zmiana energii z aktywnego celu wagowego (null = brak celu albo zgody zdrowotnej) */
  goalKcalChange: number | null;
  /** pierwszy dzień obowiązywania celu wagowego */
  goalFrom: string | null;
  /** typy dni tygodnia — do przenoszenia deficytu z dni akcentu na dni wolne i spokojne */
  week: NutritionWeek | null;
}

/** "4,1 g/kg" for what has been eaten so far; undefined without a weight. */
function perKgCaption(grams: number, weightKg: number | null): string | undefined {
  const value = gramsPerKg(grams, weightKg);
  return value === null ? undefined : t("nutrition.macros.perKg", { value: fmt(value, 1) });
}

/** Wartość z profilu (tylko do odczytu) z przejściem do profilu — rok i wzrost wpisuje się w jednym miejscu. */
function ProfileValue({ label, value }: { label: string; value: string }) {
  const router = useRouter();
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption">{label}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
        <AppText variant="label">{value}</AppText>
        <AppText variant="caption" tone="muted">
          {t("nutrition.settings.fromProfile")} ·
        </AppText>
        <TextLink label={t("nutrition.settings.changeInProfile")} variant="label" onPress={() => router.push("/wiecej/profil")} />
      </View>
    </View>
  );
}

function SettingsForm({
  profile,
  existing,
  onSave,
  onCancel,
}: {
  profile: ProfileBody | null;
  /** Zapisane ustawienia: formularz startuje z ich wartościami, a zapis zachowuje deficyt ustawiony na webie. */
  existing?: NutritionSettings | null;
  onSave: (s: Omit<NutritionSettings, "id" | "created_at" | "updated_at" | "user_id">) => Promise<void>;
  onCancel?: () => void;
}) {
  const profileYear = profile?.birth_year ?? null;
  const profileHeight = profile?.height_cm ?? null;
  const waterEditable = useWaterTargetEditable();
  const draft = settingsFormDraft(existing);
  const [sex, setSex] = useState<"male" | "female" | null>(draft.sex);
  const [birth, setBirth] = useState(draft.birth);
  const [height, setHeight] = useState(draft.height);
  const [weight, setWeight] = useState(draft.weight);
  const [water, setWater] = useState(draft.water);
  const [tried, setTried] = useState(false);
  const year = Number(localDay().slice(0, 4));
  // Z profilu: pole tylko do odczytu, a jego wartość trafia do wpisu lokalnego jako zapas (bez migracji).
  const b = profileYear ?? readNumber(birth, 1900, year - 10);
  const h = profileHeight ?? readNumber(height, 100, 250);
  const w = readNumber(weight, 25, 300);
  const wa = waterEditable ? readNumber(water, WATER.settingMlPerKg.min, WATER.settingMlPerKg.max) : null;
  function submit() {
    setTried(true);
    if (!sex || b === null || h === null || w === null || [b, h, w, wa].some(Number.isNaN)) return;
    void onSave({ sex, birth_year: Math.round(b), height_cm: Math.round(h), weight_kg: w, deficit_per_day: settingsDeficitToKeep(existing), water_ml_per_kg: wa });
  }
  // Android Return: birth year > height (only when not taken from the profile) > weight > water (only without an account); the last one saves.
  const birthIdx = 0;
  const heightIdx = birthIdx + (profileYear === null ? 1 : 0);
  const weightIdx = heightIdx + (profileHeight === null ? 1 : 0);
  const chain = useFieldChain(weightIdx + (waterEditable ? 2 : 1), submit);
  const bad = (v: number | null, required: boolean) => (tried && (Number.isNaN(v) || (required && v === null)) ? t("nutrition.errors.number") : undefined);

  return (
    <Card>
      <AppText variant="title">{t("nutrition.settings.title")}</AppText>
      <AppText variant="caption" tone="muted">
        {t("nutrition.settings.lead")}
      </AppText>
      {profileYear !== null || profileHeight !== null ? (
        <AppText variant="caption" tone="muted">
          {t("nutrition.settings.profileHint")}
        </AppText>
      ) : null}
      <Chips
        label={t("nutrition.settings.sex")}
        options={[
          { value: "female", label: t("nutrition.settings.female") },
          { value: "male", label: t("nutrition.settings.male") },
        ]}
        value={sex}
        onChange={setSex}
      />
      {profileYear !== null ? (
        <ProfileValue label={t("nutrition.settings.birthYear")} value={String(profileYear)} />
      ) : (
        <Field label={t("nutrition.settings.birthYear")} keyboardType="number-pad" numeric value={birth} onChangeText={setBirth} error={bad(b, true)} {...chain(birthIdx)} />
      )}
      {profileHeight !== null ? (
        <ProfileValue label={t("nutrition.settings.height")} value={`${profileHeight} cm`} />
      ) : (
        <Field label={t("nutrition.settings.height")} keyboardType="number-pad" numeric value={height} onChangeText={setHeight} error={bad(h, true)} {...chain(heightIdx)} />
      )}
      <Field label={t("nutrition.settings.weight")} keyboardType="decimal-pad" numeric value={weight} onChangeText={setWeight} error={bad(w, true)} {...chain(weightIdx)} />
      {waterEditable ? (
        <Field
          label={t("nutrition.water.setting")}
          keyboardType="number-pad"
          numeric
          value={water}
          placeholder={String(WATER.defaultMlPerKg)}
          onChangeText={setWater}
          hint={t("nutrition.water.settingHint")}
          error={bad(wa, false)}
          {...chain(weightIdx + 1)}
        />
      ) : null}
      <Button
        label={t("nutrition.settings.save")}
        onPress={submit}
      />
      {onCancel ? <Button label={t("common.cancel")} variant="ghost" onPress={onCancel} /> : null}
    </Card>
  );
}

export function NutritionDay() {
  const { c } = useAppTheme();
  const toast = useToast();
  const repos = useMemo(
    () => ({ nutrition: createNutritionRepo(store), wellness: createWellnessRepo(store), consents: createConsentsRepo(store) }),
    [],
  );
  const [day, setDay] = useState(() => localDay());
  const storageNote = useStorageNote();
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [editingSettings, setEditingSettings] = useState(false);
  // Swipe left = next day, right = previous day (arrows stay).
  const swipeHandlers = useSwipeStep(useCallback((dir: -1 | 1) => setDay((d) => addDays(d, dir)), []));
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  // Delete = hide at once + 5 s „Cofnij”; the server delete runs when the window ends, the app goes to background or the screen closes.
  const pendingMeals = usePendingDelete((id) => repos.nutrition.removeMeal(id), reload);
  const removeMeal = useCallback(
    (m: Meal) => {
      pendingMeals.schedule(m.id);
      toast.show({
        message: t("nutrition.meals.removed", { name: m.name }),
        undoLabel: t("common.undo"),
        durationMs: PENDING_DELETE_MS,
        onUndo: () => pendingMeals.undo(m.id),
      });
    },
    [pendingMeals, toast],
  );
  // „Dzisiaj” z chwili ostatniego sprawdzenia: po północy użytkownik, który oglądał dzisiejszy dzień, przechodzi na nowy.
  const todayRef = useRef(day);
  const mounted = useRef(false);
  const syncToday = useCallback(() => {
    if (!mounted.current) {
      mounted.current = true; // first focus: the initial load is already running
      return;
    }
    const now = localDay();
    const prev = todayRef.current;
    todayRef.current = now;
    setDay((viewed) => followToday(viewed, prev, now));
    reload(); // data may have changed elsewhere; old data stays on screen until the new arrives
  }, [reload]);
  useFocusEffect(
    useCallback(() => {
      syncToday();
    }, [syncToday]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active") syncToday();
    });
    return () => sub.remove();
  }, [syncToday]);
  // Skok z „Szybkiego dodawania” (Dziś): ?focus=meal|water przewija do sekcji, gdy dane są już wczytane.
  const { focus, day: dayParam } = useLocalSearchParams<{ focus?: string; day?: string }>();
  // Skok z karty „Wczoraj jest puste” (Dziś): ?day=YYYY-MM-DD otwiera ten dzień (tylko poprawna data, nie z przyszłości).
  const [seenDayParam, setSeenDayParam] = useState<string | undefined>(undefined);
  if (dayParam !== seenDayParam) {
    setSeenDayParam(dayParam);
    if (typeof dayParam === "string" && isDay(dayParam) && dayParam <= localDay()) setDay(dayParam);
  }
  const scrollRef = useRef<ScreenHandle>(null);
  const sectionY = useRef<Record<string, number>>({});
  const scrolledFor = useRef<string | null>(null);
  const jumpTo = useCallback((key: "meal" | "water") => {
    const y = sectionY.current[key];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - space.md), animated: true });
  }, []);
  // A tap on a row of the week card (far down the screen) opens that day and goes back up, where its meals are.
  const openDay = useCallback((d: string) => {
    setDay(d);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);
  // Add row under the summary: opens the right step of "Nowy posiłek" (and the barcode camera) and scrolls to it.
  const [addRequest, setAddRequest] = useState<AddMealRequest | null>(null);
  const openAdd = useCallback(
    (source: AddMealSource, scan = false) => {
      setAddRequest((r) => ({ source, scan, n: (r?.n ?? 0) + 1 }));
      jumpTo("meal");
    },
    [jumpTo],
  );
  /** "Kopiuj wczoraj": the whole of yesterday onto the viewed day, with the same undo toast as the meals card. */
  const copyYesterday = useCallback(async () => {
    try {
      const ids = await repos.nutrition.copyMealsTracked(addDays(day, -1), day, { fromType: null });
      if (ids.length === 0) {
        toast.show({ message: t("nutrition.meals.copyNothing") });
        return;
      }
      toast.show({
        message: tp("nutrition.meals.copied", ids.length),
        undoLabel: t("common.undo"),
        onUndo: () => void repos.nutrition.removeMeals(ids).then(reload, () => toast.show({ message: t("common.undoError") })),
      });
      reload();
    } catch {
      toast.show({ message: t("common.saveError") });
    }
  }, [repos, day, toast, reload]);
  const loaded = data !== null;
  useEffect(() => {
    if (!loaded || (focus !== "meal" && focus !== "water") || scrolledFor.current === focus) return;
    const id = setTimeout(() => {
      scrolledFor.current = focus;
      const y = sectionY.current[focus];
      if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - space.md), animated: true });
    }, 50);
    return () => clearTimeout(id);
  }, [loaded, focus]);

  const strengthOn = useStrengthOn().on;
  const loadData = useCallback(
    async (d: string): Promise<Loaded> => {
      // Waga z regeneracji i cel wagowy tylko ze zgodą na Dane o zdrowiu; bez niej cel liczy się z „Danych do wyliczeń”.
      const health = await repos.consents.isGranted("health_data");
      const [meals, foods, recent, favorites, templates, portions, waterMl, settings, profile, nutritionDay, planDays, activities, wellness, goal, week, waterRows, stripActivities] = await Promise.all([
        repos.nutrition.mealsForDay(d),
        repos.nutrition.ownFoods(),
        repos.nutrition.recentFoods(),
        repos.nutrition.favoriteFoodIds(),
        repos.nutrition.ownTemplates(),
        repos.nutrition.usualPortions(),
        repos.nutrition.waterFor(d),
        repos.nutrition.getSettings(),
        repos.nutrition.profileBody(),
        repos.nutrition.getDay(d),
        repos.nutrition.planDaysFor(d),
        repos.nutrition.activitiesFor(d),
        health ? repos.wellness.range(addDays(d, -35), d) : Promise.resolve([]),
        health ? activeGoalEnergy(store, localDay()) : Promise.resolve(null),
        repos.nutrition.weekFor(d),
        repos.nutrition.waterBetween(addDays(d, -6), d),
        repos.nutrition.activitiesBetween(addDays(d, -6), d),
      ]);
      const goalKcalChange = goalChangeOn(goal, d);
      const goalFrom = goal?.from ?? null;
      const strength = strengthOn ? await strengthDayMinutes(store, d, activities, true) : null;
      return { day: d, strength, meals, foods, recent, favorites, templates, portions, waterMl, waterRows, trainingDates: (stripActivities ?? []).map((a) => a.local_date), settings, profile, nutritionDay, planDays, activities, wellness, health, goalKcalChange, goalFrom, week };
    },
    [repos, strengthOn],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setFailed(false);
      const loaded = await loadData(day);
      if (cancelled) return;
      setData(loaded);
      setUpdatedAt(Date.now());
      setRefreshFailed(false);
    })().catch(() => {
      // Błąd odczytu: komunikat z ponowieniem zamiast wiecznego „Wczytuję…”.
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [loadData, day, version]);

  /** Pull-to-refresh: wczytuje od nowa; przy błędzie zostają poprzednie dane i cicha linia o nieudanym odświeżeniu. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setData(await loadData(day));
      setUpdatedAt(Date.now());
      setRefreshFailed(false);
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  }, [loadData, day]);

  // Stable object so the week card reloads only when the screen data changes.
  const weekInput = useMemo(
    () => (data ? { settings: data.settings, profile: data.profile, planDays: data.planDays, wellness: data.wellness, week: data.week, goalFrom: data.goalFrom } : null),
    [data],
  );

  if (!data || data.day !== day || !weekInput) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState shape="cards" />}
      </Screen>
    );
  }

  // Typ dnia, km, waga i cel tak samo jak na web (rok i wzrost z profilu, jeśli są).
  const resolved = resolveNutritionDay(data);
  const { kind, planKind, target } = resolved;
  const meals = withoutPending(data.meals, pendingMeals.state);
  const groups = mealGroups(meals, data.foods, kind);
  const { score, quality } = dayQualityOf(meals, groups);
  const eaten = mealTotals(meals);
  const balance = target ? dayBalance(target.kcal, eaten.kcal) : null;
  const fuelHint = fuelHintForDay(data, resolved, meals);
  const recoveryNote = recoveryMealForDay(data, resolved, meals);
  const training = trainingMealsForDay(data, meals);

  return (
    <Screen
      scrollRef={scrollRef}
      keyboardShouldPersistTaps="handled"
      refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}
    >
      <View {...swipeHandlers} style={{ gap: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Button label="‹" variant="secondary" accessibilityLabel={t("nutrition.date.prev")} onPress={() => setDay(addDays(day, -1))} />
        <AppText variant="label" style={{ flex: 1, textAlign: "center" }}>
          {dayLabel(day)}
        </AppText>
        <Button label="›" variant="secondary" accessibilityLabel={t("nutrition.date.next")} onPress={() => setDay(addDays(day, 1))} />
      </View>
      {updatedAt !== null ? <RefreshStatus updatedAt={updatedAt} refreshFailed={refreshFailed} /> : null}
      {day !== localDay() ? <Button label={t("nutrition.date.today")} variant="ghost" onPress={() => setDay(localDay())} /> : null}
      {day === localDay() ? <CatchUpStrip today={day} nutrition={repos.nutrition} wellness={repos.wellness} consents={repos.consents} onPick={setDay} /> : null}

      {/* Without body data the day still opens on food: the form takes the target card's place only when asked for (#2444). */}
      {!data.settings && editingSettings ? (
        <SettingsForm
          profile={data.profile}
          existing={null}
          onCancel={() => setEditingSettings(false)}
          onSave={async (s) => {
            await repos.nutrition.saveSettings(s);
            setEditingSettings(false);
            reload();
          }}
        />
      ) : (
        <Card>
          <AppText variant="title">{t("nutrition.target.title")}</AppText>
          {target && balance ? (
            <>
              {/* Summary first: eaten vs the training-aware target (number, bar, state word), then the three macros. */}
              <ProgressMeter
                domain="food"
                value={eaten.kcal}
                target={target.kcal}
                label={t("nutrition.target.ringLabel", { eaten: fmt(eaten.kcal, 0), target: fmt(target.kcal, 0) })}
                stateLabel={{ met: t("nutrition.target.ringMet"), over: t("nutrition.target.over") }}
              >
                <BigNumber value={fmt(eaten.kcal, 0)} unit={t("nutrition.kcalUnit")} size="card" />
              </ProgressMeter>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.lg }}>
                <Stat label={t("nutrition.target.goal")} value={fmt(target.kcal, 0)} unit={t("nutrition.kcalUnit")} grid />
                <Stat
                  label={balance.remaining >= 0 ? t("nutrition.target.left") : t("nutrition.target.over")}
                  value={fmt(Math.abs(balance.remaining), 0)}
                  unit={t("nutrition.kcalUnit")}
                  grid
                />
              </View>
              <MacroBars
                overLabel={t("nutrition.target.over")}
                bars={[
                  { key: "protein", label: t("nutrition.macros.protein"), value: eaten.proteinG, target: target.macros.proteinG, unit: "g", caption: perKgCaption(eaten.proteinG, resolved.weightKg) },
                  {
                    key: "carbs",
                    label: t("nutrition.macros.carbs"),
                    value: eaten.carbsG,
                    target: target.macros.carbsRangeG.min,
                    targetText: carbsTargetLabel(target.macros.carbsRangeG, (g) => fmt(g, 0)),
                    unit: "g",
                    caption: perKgCaption(eaten.carbsG, resolved.weightKg),
                  },
                  { key: "fat", label: t("nutrition.macros.fat"), value: eaten.fatG, target: target.macros.fatG, unit: "g" },
                ]}
              />
              <WhyTargetSheet input={{ target, kind, kindSource: resolved.kindSource, runKm: resolved.runKm, runSource: resolved.runSource, energySource: resolved.energySource, weightKg: resolved.weightKg, strengthMin: resolved.strengthMin, strengthPlanned: resolved.strengthPlanned }} />
              {!target.reductionAllowed ? <Note text={t("nutrition.target.minor")} /> : null}
              {target.carbsReduced ? <Note text={t("nutrition.target.carbsReduced")} /> : null}
              {target.kcalFloor !== null ? <Note text={t("nutrition.target.kcalFloor", { kcal: fmt(target.kcalFloor, 0) })} /> : null}
              {weightTrend(data.wellness, day).lossTooFast ? <Note text={t("nutrition.wellness.lossTooFast")} /> : null}
              {resolved.deficitShift && target.deficit > resolved.deficitShift.averagePerDay + 0.5 ? (
                <AppText variant="caption" tone="muted">
                  {t("nutrition.target.deficitShifted", { average: fmt(resolved.deficitShift.averagePerDay, 0) })}
                </AppText>
              ) : null}
            </>
          ) : (
            <>
              <Note text={data.settings ? t("nutrition.target.needsWeight") : t("nutrition.target.needsSettings")} />
              {data.settings ? null : <Button label={t("nutrition.target.addSettings")} variant="secondary" onPress={() => setEditingSettings(true)} />}
            </>
          )}
          <ExtrasLine extras={dayExtrasTotals(meals)} />
          <Chips
            label={t("nutrition.dayKind.label")}
            options={DAY_KINDS.map((k) => ({ value: k, label: t(`nutrition.dayKind.${k}`) }))}
            value={kind}
            onChange={(k) => void repos.nutrition.saveDay(day, { kind: k }).then(reload)}
          />
          {planKind ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.dayKind.fromPlan", { kind: t(`nutrition.dayKind.${planKind}`) })}
            </AppText>
          ) : resolved.kindSource === "journal" ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.dayKind.fromJournal", { kind: t(`nutrition.dayKind.${kind}`) })}
            </AppText>
          ) : null}
        </Card>
      )}

      <QuickLogRow
        accessibilityLabel={t("nutrition.addRow.label")}
        actions={[
          { key: "search", label: t("nutrition.addRow.search"), icon: <Icon name="search" size={18} color={c.ink} />, onPress: () => openAdd("search") },
          { key: "scan", label: t("nutrition.addRow.scan"), icon: <Icon name="barcode" size={18} color={c.ink} />, onPress: () => openAdd("search", true) },
          { key: "quick", label: t("nutrition.addRow.quick"), icon: <Icon name="plus" size={18} color={c.ink} />, onPress: () => openAdd("quick") },
          { key: "copy", label: t("nutrition.addRow.copyYesterday"), icon: <Icon name="copy" size={18} color={c.ink} />, onPress: () => void copyYesterday() },
          { key: "templates", label: t("nutrition.addRow.templates"), icon: <Icon name="list" size={18} color={c.ink} />, onPress: () => openAdd("templates") },
          { key: "line", label: t("nutrition.addRow.line"), icon: <Icon name="edit" size={18} color={c.ink} />, onPress: () => openAdd("line") },
          { key: "water", label: t("nutrition.addRow.water"), icon: <Icon name="water" size={18} color={c.ink} />, onPress: () => jumpTo("water") },
        ]}
      />
      {fuelHint ? (
        <Note
          text={t(`nutrition.fuelHint.${fuelHint.when === "tomorrow" ? "tomorrow" : fuelHint.status === "low" ? "todayLow" : "todayOk"}`, {
            kind: t(`nutrition.dayKind.${fuelHint.kind}`).toLowerCase(),
            logged: fmt(fuelHint.carbsLoggedG, 0),
            target: fmt(fuelHint.carbsTargetG, 0),
          })}
        />
      ) : null}
      {training.preSession ? <PreSessionLine data={training.preSession} /> : null}
      {recoveryNote ? <RecoveryNoteLine key={`recovery-${day}`} note={recoveryNote} day={day} /> : null}

      <MealsSection day={day} groups={groups} windows={training.windows} foods={data.foods} repo={repos.nutrition} onSaved={reload} onRemove={removeMeal} />

      <View onLayout={(e) => (sectionY.current.meal = e.nativeEvent.layout.y)}>
        <AddMeal
          request={addRequest}
          data={data}
          repo={repos.nutrition}
          onSaved={reload}
          remaining={target ? { kcal: target.kcal - eaten.kcal, proteinG: target.macros.proteinG - eaten.proteinG } : null}
        />
      </View>

      <View onLayout={(e) => (sectionY.current.water = e.nativeEvent.layout.y)}>
        <WaterCard
          ml={data.waterMl}
          targetMl={resolved.waterTargetMl}
          perKg={resolved.waterMlPerKg}
          bonusMl={resolved.waterBonusMl}
          weightKg={resolved.weightKg}
          strip={{ day, rows: data.waterRows, trainingDates: data.trainingDates }}
          onAdd={async (delta) => {
            // A failed write rejects, so the card shows the error and the total stays unchanged.
            await repos.nutrition.addWater(day, delta);
            // Dodanie wody: potwierdzenie z „Cofnij” (odejmuje dokładnie tyle, ile dodano).
            if (delta > 0)
              toast.show({
                message: t("nutrition.water.added", { ml: delta }),
                undoLabel: t("common.undo"),
                onUndo: () => void repos.nutrition.addWater(day, -delta).then(reload, () => toast.show({ message: t("common.saveError") })),
              });
            await reload();
          }}
        />
      </View>

      <QualityCard score={score} quality={quality} empty={groups.length === 0} proteinSpread={proteinSpreadOf(meals, day, localDay())} />

      {data.health ? <WellnessDayCard key={day} day={day} row={data.wellness.find((w) => w.day === day) ?? null} repo={repos.wellness} onSaved={reload} /> : null}

      <WeekCard key={`week-${day}`} day={day} nutrition={repos.nutrition} store={store} input={weekInput} health={data.goalFrom !== null} consent={data.health} onPickDay={openDay} />

      <Disclosure label={t("nutrition.moreTitle")} hint={t("nutrition.moreHint")} testID="nutrition-more">
        {data.settings && editingSettings ? (
          <SettingsForm
            profile={data.profile}
            existing={data.settings}
            onCancel={() => setEditingSettings(false)}
            onSave={async (s) => {
              await repos.nutrition.saveSettings(s);
              setEditingSettings(false);
              reload();
            }}
          />
        ) : data.settings ? (
          <Button label={t("nutrition.settings.edit")} variant="secondary" onPress={() => setEditingSettings(true)} />
        ) : null}
        <Card>
          <AppText variant="title">{t("nutrition.add.sources.foods")}</AppText>
          <MyFoods foods={data.foods} repo={repos.nutrition} onChanged={reload} />
        </Card>
        <ExportCard day={day} />
      </Disclosure>

      <AppText variant="caption" tone="muted">
        {t("nutrition.disclaimer")}
      </AppText>
      {storageNote ? (
        <AppText variant="caption" tone="muted">
          {storageNote}
        </AppText>
      ) : null}
      </View>
    </Screen>
  );
}
