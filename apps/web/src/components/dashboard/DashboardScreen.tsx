"use client";

import { useState, useSyncExternalStore } from "react";
import { warsawHour } from "@wydolni/core/activity-model";
import { isModuleOn } from "@wydolni/core/app-modules";
import { firstSteps, isFirstRun } from "@wydolni/core/first-run";
import { loggedRunRowId } from "@wydolni/core/run-note";
import { tomorrowPreview } from "@wydolni/core/plan-tomorrow";
import { applyTilePrefs } from "@wydolni/core/tile-prefs";
import { daysSinceWeighIns, hasOpenRunLog, keepsFoodDiary, todayActions, todayAdvice, todaySession, weighInDue } from "@wydolni/core/today-focus";
import { EXTRA_LOAD_DAYS } from "@wydolni/core/readiness";
import { runLoadStatus } from "@wydolni/core/training-load";
import { grantedFrom } from "@wydolni/data/consents";
import { GOAL_KIND_DB } from "@wydolni/data/goals";
import { catalogCodeFromId, isFromCoach, planDayHeadline, planDayKm } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { HabitsToday } from "@/components/goals/Habits";
import { goalRepos, type GoalsData } from "@/components/goals/model";
import { YearPromoCard } from "@/components/journal/YearPromoCard";
import type { GatedPurpose } from "@/components/legal/ConsentGate";
import { ConsentsProvider, useConsents } from "@/components/legal/useConsents";
import { computeDay, useDayData, useRepos } from "@/components/nutrition/model";
import { AdherenceCard, BreakReturnCard } from "@/components/plan/AdaptPanel";
import { repos as planRepos, useLocalData } from "@/components/plan/data";
import { dayMonth, weekdayLong } from "@/components/plan/format";
import { MissedCard } from "@/components/plan/MissedCard";
import { isRaceDay } from "@/components/plan/PlanDayCard";
import { Loading, SectionTitle, Segmented } from "@/components/plan/ui";
import { StrengthTodayView, useStrengthToday } from "@/components/strength/StrengthTodayCard";
import { GymInviteCard } from "@/components/strength/GymInviteCard";
import { useStrengthLoad } from "@/components/strength/useStrengthLoad";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { H1_CLASS } from "@/components/ui/layout";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { UpdatedLine } from "@/components/ui/UpdatedLine";
import { useSave } from "@/components/ui/useSave";
import { useHiddenTiles } from "@/lib/hidden-tiles";
import { useCoachesAnyoneOrPending, usePlanCoach } from "@/lib/coaching";
import { useModules } from "@/lib/modules";
import { CoachNewsCards } from "./CoachNewsCards";
import { FirstStepsCard, readFirstStepsDismissed } from "./FirstStepsCard";
import { GoalTiles } from "./GoalTiles";
import { LastWeekCard } from "./LastWeekCard";
import {
  buildTiles,
  foodToday,
  lastWeekView,
  lifestyle,
  loadDashboard,
  logsMood,
  logsWellness,
  longRunToday,
  runs,
  scopedGoals,
  stepsWeek,
} from "./model";
import { ReadinessCard } from "./ReadinessCard";
import { readinessView } from "./readiness-model";
import { ReluctanceCard } from "./ReluctanceCard";
import { TodayActions } from "./TodayActions";
import { FoodTodayCard, SessionOptions, TodayCard } from "./TodayCard";
import { RunWeekCard, StepsWeekCard } from "./WeekCard";

const SCALE = ["1", "2", "3", "4", "5"] as const;

/** Samopoczucie w dwóch wierszach (nastrój, energia) — jedno kliknięcie, bez opisu. */
function MoodCard({
  goals,
  today,
  onSaved,
}: {
  goals: GoalsData;
  today: string;
  onSaved: () => void;
}) {
  const day = goals.data.days.find((d) => d.day === today);
  const options = SCALE.map((v) => ({ value: v, label: v }));
  const save = useSave();
  const [saved, setSaved] = useState(false);
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("dashboard.mood.title")}</SectionTitle>
      {(["mood", "energy"] as const).map((field) => {
        const value = day?.[field];
        return (
          <div
            key={field}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
          >
            <span className="text-sm text-ink">
              <span className="font-medium">{t(`goals.mood.${field}`)}</span>
              {typeof value === "number" ? (
                <span className="text-muted">
                  {" "}
                  · {t(`goals.mood.scale.s${value}` as "goals.mood.scale.s1")}
                </span>
              ) : null}
            </span>
            <Segmented
              label={t(`goals.mood.${field}`)}
              size="sm"
              value={typeof value === "number" ? String(value) : ""}
              options={options}
              onChange={async (v) => {
                const ok = await save.run(() =>
                  goalRepos().wellness.saveDay(today, { [field]: Number(v) }),
                );
                setSaved(ok);
                if (ok) onSaved();
              }}
            />
          </div>
        );
      })}
      {save.error ? (
        <p role="alert" className="text-sm text-bad">
          {t("common.saveError")}
        </p>
      ) : saved ? (
        <p role="status" className="text-sm text-muted">
          {t("goals.mood.saved")}
        </p>
      ) : null}
    </Card>
  );
}

const noSubscription = () => () => {};

/** Godzina w Warszawie; znamy ją dopiero w przeglądarce (null przy prerenderze). */
const useWarsawHour = () =>
  useSyncExternalStore(
    noSubscription,
    () => warsawHour(new Date()),
    () => null,
  );

/** Powitanie zależne od pory dnia (prerender pokazuje neutralne). */
function greetingFor(hour: number | null): string {
  if (hour === null) return t("dashboard.title");
  return t(
    hour < 11
      ? "dashboard.greeting.morning"
      : hour < 18
        ? "dashboard.greeting.day"
        : "dashboard.greeting.evening",
  );
}

/**
 * „Dziś” — pierwsza strona panelu, odpowiada na jedno pytanie: co dziś robię (#2316). Od góry: dzisiejszy trening z uwagą
 * trenera i jedną główną akcją, gotowość w jednym zdaniu, propozycja zmiany planu (jeśli jest), jedzenie na dziś; obok
 * tydzień, a cele i podsumowania są zwinięte. Co się pokaże, zależy od trybu z profilu i włączonych modułów; dane o zdrowiu
 * tylko po zgodzie. O tym, które zdanie i która akcja wygrywa, decyduje core (`today-focus`), nie ten ekran.
 */
export function DashboardScreen() {
  return (
    <ConsentsProvider value={useConsents()}>
      <Today />
    </ConsentsProvider>
  );
}

function Today() {
  const { data, today, loadedAt, error, reload } = useLocalData(loadDashboard);
  const strengthLoad = useStrengthLoad(EXTRA_LOAD_DAYS);
  const strength = useStrengthToday();
  const { states } = useConsents();
  const hour = useWarsawHour();
  const modules = useModules();
  const hiddenTiles = useHiddenTiles();
  const planCoach = usePlanCoach();
  const coaches = useCoachesAnyoneOrPending();
  // Karta „Wracasz po przerwie” zastępuje kartę opuszczonych treningów (jedna propozycja zmian naraz).
  const [breakShown, setBreakShown] = useState(false);
  const [missedShown, setMissedShown] = useState(false);
  const [easierWeek, setEasierWeek] = useState(false);
  // Schowanie pierwszych kroków pamiętamy w przeglądarce (nie w bazie).
  const [stepsDismissed, setStepsDismissed] = useState(readFirstStepsDismissed);
  // Wyłączony moduł znika też z „Dziś”; bez wyboru modułów decyduje tryb z profilu.
  const showRun = Boolean(data && runs(data.userType) && (modules === null || isModuleOn(modules, "running")));
  const showLife = Boolean(data && lifestyle(data.userType));
  const showFood = showLife && (modules === null || isModuleOn(modules, "nutrition"));
  // Jedzenie na dziś: ten sam model dnia co ekran „Żywienie” (po zgodzie na dziennik żywienia).
  const nutritionRepos = useRepos();
  const wantFood = Boolean(showFood && today && states?.nutrition_data.granted);
  const dayState = useDayData(
    nutritionRepos,
    wantFood ? today : null,
    states ? states.health_data.granted : null,
    strength.on,
  );

  if (!data || !today || !states)
    return (
      <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="cards" />
    );

  const granted = grantedFrom(states);
  const goals = scopedGoals(data.goals, granted);
  const food = wantFood && dayState.data ? foodToday(dayState.data, computeDay(dayState.data)) : null;
  const mealDays = granted.nutrition_data ? (data.mealDays ?? []) : [];

  const header = (
    <header className="flex flex-col">
      <p className="text-sm text-muted">
        {weekdayLong(today)}, {dayMonth(today)}
      </p>
      <h1 className={H1_CLASS}>{greetingFor(hour)}</h1>
    </header>
  );

  const zones = data.athlete.zones;
  const steps = firstSteps({
    running: showRun,
    nutrition: showFood,
    strength: strength.on,
    hasActivity: data.activeDates.length > 0,
    hasMeal: mealDays.length > 0,
    hasStrengthPlan: strength.data !== null && !strength.data.empty,
    hasProfile: showRun ? zones.t10k !== null || zones.hr !== null : food?.kcal.target != null,
    modulesChosen: modules !== null,
    hasGoal: data.hasUpcomingPlan || goals.active.length > 0 || goals.races.length > 0 || planCoach || data.days.some(isFromCoach),
  });
  const firstRun = !stepsDismissed && steps.next !== null && !strength.failed && data.mealDays !== null && isFirstRun({ ...data, mealDays, hasStrengthPlan: strength.data !== null && !strength.data.empty }, 0);
  // A coach opens this screen for the athletes: with an empty account of their own the first steps wait folded below.
  if (firstRun && (strength.pending || coaches === null)) return <Loading text={t("common.loading")} onRetry={reload} skeleton="cards" />;
  if (firstRun && !coaches)
    return (
      <>
        {header}
        <FirstStepsCard list={steps} running={showRun} folded={false} onDismiss={() => setStepsDismissed(true)} />
      </>
    );

  const todays = showRun ? data.days.filter((d) => d.day === today) : [];
  const sessionRows = todays.map((r) => ({ status: r.status, race: isRaceDay(r), id: r.id, plannedKm: planDayKm(r) }));
  const session = showRun ? todaySession(sessionRows, data.days.length > 0) : "none";
  const open = todays.filter((r) => r.status === "planned");
  const nextOpen = (session === "race" ? open.find(isRaceDay) : open[0]) ?? null;
  const executed = data.executed.find((e) => e.date === today);
  const executedToday = executed?.distanceKm ?? null;
  const runLogged = hasOpenRunLog(sessionRows, executed);
  // The run still ahead today with a catalogue unit (race days are not judged); the card may add its short-sleep line.
  const plannedRow = runLogged ? undefined : open.find((r) => !isRaceDay(r) && r.catalog_unit_id !== null);
  const plannedToday = plannedRow ? { kind: "run" as const, unit: catalogCodeFromId(plannedRow.catalog_unit_id) } : null;
  const raceName = (id: string | null) => goals.races.find((r) => r.id === id)?.name;

  // One verdict for the whole screen: run load plus logged strength sessions.
  const load = runLoadStatus(data.loadDays, today, strengthLoad);
  const readiness = granted.health_data ? readinessView(goals.data.days, today, load) : null;
  const ready = readiness?.kind === "ready" ? readiness : null;
  const advice = todayAdvice({
    readiness: ready,
    session,
    runLogged,
    longRun: longRunToday(todays),
    easierPlanProposed: breakShown || easierWeek,
    missedAsked: missedShown,
    strengthPlanned: strength.state === "planned",
    trainingDone: data.trainedDates.includes(today),
    fromCoach: nextOpen !== null && isFromCoach(nextOpen),
  });
  // Without an entry for today the readiness line shows only to people who log these values.
  const wellnessInUse = logsWellness(goals.data.days, today);

  const strengthToday = strength.state !== "none";
  const strengthFirst = !showRun && strength.on;
  const chosen = todayActions({
    hour,
    running: showRun,
    session,
    runLogged,
    verdict: ready?.verdict ?? null,
    hasPlan: data.hasUpcomingPlan,
    strength: strength.state,
    food: showFood
      ? { keepsDiary: keepsFoodDiary(mealDays, today), mealTypes: food?.meals.map((m) => m.key) ?? [] }
      : null,
    weighInDue: weighInDue(granted.health_data ? daysSinceWeighIns(goals.data.days.map((d) => ({ day: d.day, weightKg: d.weightKg })), today) : []),
  });
  // The food and strength cards on this screen have their own buttons, so "Więcej" does not repeat them.
  const actions = {
    primary: chosen.primary,
    more: chosen.more.filter((kind) => !(kind === "meal" && food) && kind !== "strength"),
  };
  // Hold the button until food and strength are read, so it does not change under the finger.
  const waiting = (wantFood && !dayState.data && !dayState.error) || strength.pending;
  const headline = nextOpen ? planDayHeadline(nextOpen, raceName(nextOpen.race_id)) : null;
  const actionRow = waiting ? (
    <SkeletonBlock className="h-10 w-40 pointer-coarse:h-11" />
  ) : (
    <TodayActions
      actions={actions}
      hour={hour}
      confirmLabel={open.length > 1 ? (headline?.catalog?.name ?? headline?.text) : null}
      raceHref={nextOpen?.race_id ? `/app/starty/${nextOpen.race_id}` : "/app/starty"}
      onConfirm={async () => {
        if (!nextOpen) return;
        await planRepos().plan.setStatus(nextOpen.id, "done");
        reload();
      }}
    >
      {nextOpen ? (
        <>
          <SessionOptions row={nextOpen} athlete={data.athlete} shortRun={advice.shortRun} onChanged={reload} />
          {advice.reluctance ? <ReluctanceCard /> : null}
        </>
      ) : null}
    </TodayActions>
  );
  // The action row sits in the first card of the day: the run, else the strength session, else food. When the action is
  // the strength session, it sits in that card, so a free running day does not show the same button twice.
  const strengthShown = strength.data !== null;
  const rowIn = strengthShown && (strengthFirst || actions.primary === "strength") ? "strength" : showRun ? "run" : food ? "food" : "none";

  const strengthCard = (
    <StrengthTodayView
      strength={strength}
      readiness={ready?.verdict ?? null}
      ownButton={actions.primary !== "strength"}
      actions={rowIn === "strength" ? actionRow : undefined}
    />
  );
  const readinessCard = readiness && (ready || wellnessInUse) ? (
    <ReadinessCard days={goals.data.days} today={today} recentLoad={load} advice={advice} plannedToday={plannedToday} lastHard={data.lastHard} />
  ) : null;
  const foodCard = food ? (
    <FoodTodayCard
      food={food}
      ownButton={actions.primary !== "meal"}
      actions={rowIn === "food" ? actionRow : undefined}
      onAddWater={async (ml) => {
        await nutritionRepos.nutrition.addWater(today, ml);
        dayState.reload();
        reload();
      }}
    />
  ) : null;

  const moodInUse = logsMood(goals.data.days, today);
  const canLogMood = showLife && Boolean(granted.health_data);
  const moodCard = canLogMood ? <MoodCard goals={goals} today={today} onSaved={reload} /> : null;
  const week = stepsWeek(goals, today);
  const lastWeek = showRun ? lastWeekView({ ...data, goals }, today, Boolean(granted.health_data)) : null;
  // The week card and the food card already show these two numbers.
  const kmGoal = goals.active.some((g) => g.kind === GOAL_KIND_DB.weeklyKm);
  const tiles = applyTilePrefs(buildTiles(data, today, granted, null), hiddenTiles).filter(
    (tile) => showRun ? tile.key !== "weekKm" || kmGoal : !["weekKm", "streak", "race"].includes(tile.key),
  );
  const missing: GatedPurpose[] = [
    ...(showFood && !granted.nutrition_data ? (["nutrition_data"] as const) : []),
    ...(showLife && !granted.health_data ? (["health_data"] as const) : []),
  ];

  const side = (
    <>
      {showRun ? <RunWeekCard data={data} today={today} /> : null}
      {goals.habits.length > 0 ? <HabitsToday habits={goals.habits} today={today} onChanged={reload} /> : null}
      {moodInUse ? moodCard : null}
    </>
  );
  // Someone waits for an answer: right under today's session, first for a coach who has no plan of their own.
  const coachFirst = coaches === true && !data.hasUpcomingPlan;
  const newsCards = <CoachNewsCards first={coachFirst} />;
  const hasSide = showRun || goals.habits.length > 0 || (moodInUse && canLogMood);

  return (
    <>
      {header}

      <div className={hasSide ? "grid items-start gap-4 wide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "grid gap-4"}>
        <div className="flex min-w-0 flex-col gap-4">
          {coachFirst ? newsCards : null}
          {/* 1. Today's session with the coach's note and the one primary action. */}
          {showRun ? (
            <TodayCard
              rows={todays}
              athlete={data.athlete}
              executedKm={executedToday}
              runRowId={loggedRunRowId(sessionRows, executed)}
              raceName={raceName}
              weekHasPlan={data.days.length > 0}
              trained={data.trainedDates.includes(today)}
              tomorrow={loadedAt !== null ? tomorrowPreview(data.upcomingDays, today, warsawHour(new Date(loadedAt))) : null}
              actions={rowIn === "run" ? actionRow : null}
              onChanged={reload}
            />
          ) : null}
          {strengthFirst || strengthToday ? strengthCard : null}
          {coachFirst ? null : newsCards}
          {strengthFirst && strength.failed ? <Loading text={t("common.loading")} error onRetry={strength.reload} skeleton="cards" /> : null}
          {rowIn === "food" ? foodCard : null}
          {rowIn === "none" ? actionRow : null}

          {/* 2. Readiness in one sentence; then at most one proposal that changes the plan (none on a "rest" day). */}
          {readinessCard}
          {showRun && data.hasUpcomingPlan && advice.planProposals ? (
            <>
              <BreakReturnCard today={today} onApplied={reload} onVisible={setBreakShown} />
              {breakShown ? null : <MissedCard today={today} notToday={!advice.moveToToday} onApplied={reload} onVisible={setMissedShown} />}
              {breakShown || missedShown ? null : <AdherenceCard today={today} onApplied={reload} onVisible={setEasierWeek} />}
            </>
          ) : null}

          {/* 3. Food for the day. */}
          {rowIn === "food" ? null : foodCard}
        </div>
        {hasSide ? <div className="flex min-w-0 flex-col gap-4">{side}</div> : null}
      </div>

      {stepsDismissed ? null : <FirstStepsCard list={steps} running={showRun} folded onDismiss={() => setStepsDismissed(true)} />}

      {showRun && data.hasUpcomingPlan ? <GymInviteCard /> : null}

      {/* 4. Look-backs and goals: folded, each opens its own screen. */}
      <Disclosure summary={t("dashboard.focus.rest")}>
        <div className="flex flex-col gap-4">
          <GoalTiles tiles={tiles} missing={missing} />
          {strength.on && !strengthFirst && !strengthToday ? strengthCard : null}
          {moodInUse ? null : moodCard}
          {!showRun && showLife && granted.health_data ? <StepsWeekCard days={week.days} target={week.target} today={today} /> : null}
          {lastWeek ? <LastWeekCard view={lastWeek} showHint={advice.lookBackHint} /> : null}
          {showRun ? <YearPromoCard today={today} /> : null}
        </div>
      </Disclosure>

      <UpdatedLine updatedAt={loadedAt} onRefresh={reload} />
    </>
  );
}
