"use client";

import { useState, useSyncExternalStore } from "react";
import { warsawHour } from "@wydolni/core/activity-model";
import { applyTilePrefs } from "@wydolni/core/tile-prefs";
import { grantedFrom } from "@wydolni/data/consents";
import { t } from "@wydolni/ui-tokens/i18n";
import { useHiddenTiles } from "@/lib/hidden-tiles";
import { HabitsToday } from "@/components/goals/Habits";
import { goalRepos, type GoalsData } from "@/components/goals/model";
import type { GatedPurpose } from "@/components/legal/ConsentGate";
import { ConsentsProvider, useConsents } from "@/components/legal/useConsents";
import { MEAL_FOCUS_HREF } from "@/components/nutrition/focus-link";
import { computeDay, useDayData, useRepos } from "@/components/nutrition/model";
import { useLocalData } from "@/components/plan/data";
import { dayMonth, weekdayLong } from "@/components/plan/format";
import { Loading, SectionTitle, Segmented } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { QuickLogRow, type QuickLogAction } from "@/components/ui/QuickLogRow";
import { useSave } from "@/components/ui/useSave";
import { GoalTiles } from "./GoalTiles";
import {
  AdherenceCard,
  BreakReturnCard,
  FEELING_HASH,
} from "@/components/plan/AdaptPanel";
import { MissedCard } from "@/components/plan/MissedCard";
import { ADD_WORKOUT_HASH } from "@/components/journal/links";
import { YearPromoCard } from "@/components/journal/YearPromoCard";
import { StrengthTodayCard } from "@/components/strength/StrengthTodayCard";
import { useStrengthLoad } from "@/components/strength/useStrengthLoad";
import { FirstPlanCard } from "./FirstPlanCard";
import { FirstRunCard, readFirstRunDismissed } from "./FirstRunCard";
import { isFirstRun } from "@wydolni/core/first-run";
import { runLoadStatus } from "@wydolni/core/training-load";
import { useStrengthOn } from "@/lib/coaching";
import { ReadinessCard } from "./ReadinessCard";
import { readinessView } from "./readiness-model";
import { YesterdayNudgeCard } from "./YesterdayNudgeCard";
import { ReluctanceCard } from "./ReluctanceCard";
import { LastWeekCard } from "./LastWeekCard";
import {
  buildTiles,
  foodToday,
  lastWeekView,
  lifestyle,
  loadDashboard,
  runs,
  scopedGoals,
  stepsWeek,
  plannedSessionToday,
} from "./model";
import { TodayCard } from "./TodayCard";
import { tomorrowPreview } from "@wydolni/core/plan-tomorrow";
import { TodayStatusStrip } from "./TodayStatusStrip";
import { RunWeekCard, StepsWeekCard } from "./WeekCard";
import { WeekStrip } from "./WeekStrip";
import { H1_CLASS } from "@/components/ui/layout";
import { UpdatedLine } from "@/components/ui/UpdatedLine";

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

/** Powitanie zależne od pory dnia; godzinę znamy dopiero w przeglądarce (prerender pokazuje neutralne). */
function useGreeting(): string {
  const hour = useSyncExternalStore(
    noSubscription,
    () => warsawHour(new Date()),
    () => null,
  );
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
 * Pulpit — pierwsza strona panelu. Od góry: postęp celów (kafle w kolorach obszarów), dzisiejszy dzień
 * i tydzień, potem nawyki i samopoczucie. Zawartość zależy od trybu z profilu: kto biega, widzi plan, start
 * i kilometry; „lifestyle” — kalorie, wagę, sen i kroki; „oba” — wszystko. Dane o zdrowiu tylko po zgodzie.
 */
const QUICK_LOG: readonly QuickLogAction[] = [
  { key: "meal", label: t("nutrition.quickLog.meal"), icon: <Icon name="nutrition" size={18} />, href: MEAL_FOCUS_HREF },
  { key: "water", label: t("nutrition.quickLog.water"), icon: <Icon name="plus" size={18} />, href: "/app/zywienie#water" },
];

export function DashboardScreen() {
  const { data, today, loadedAt, error, reload } = useLocalData(loadDashboard);
  const strengthLoad = useStrengthLoad(28);
  const consents = useConsents();
  const { states } = consents;
  const greeting = useGreeting();
  const hiddenTiles = useHiddenTiles();
  // Karta „Wracasz po przerwie” zastępuje kartę opuszczonych treningów (jedna propozycja zmian naraz).
  const [breakShown, setBreakShown] = useState(false);
  const [missedShown, setMissedShown] = useState(false);
  // Pominięcie pierwszego uruchomienia pamiętamy w przeglądarce (nie w bazie).
  const [firstRunSkipped, setFirstRunSkipped] = useState(readFirstRunDismissed);
  // Jedzenie na dziś: ten sam model dnia co ekran „Żywienie” (tylko tryb lifestyle/oba i po zgodzie na dziennik żywienia).
  const nutritionRepos = useRepos();
  const wantFood = Boolean(
    data &&
    today &&
    states &&
    lifestyle(data.userType) &&
    states.nutrition_data.granted,
  );
  const dayState = useDayData(
    nutritionRepos,
    wantFood ? today : null,
    states ? states.health_data.granted : null,
    useStrengthOn(),
  );

  if (!data || !today || !states)
    return (
      <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="cards" />
    );

  const granted = grantedFrom(states);
  const type = data.userType;
  const goals = scopedGoals(data.goals, granted);
  // Werdykt gotowości (tylko ze zgodą na dane o zdrowiu) — karta siłowni dodaje podpowiedź przy ciężkiej sesji (#2115).
  const readinessToday = granted.health_data ? readinessView(goals.data.days, today, runLoadStatus(data.loadDays, today)) : null;
  const readinessVerdict = readinessToday?.kind === "ready" ? readinessToday.verdict : null;
  const food = dayState.data
    ? foodToday(dayState.data, computeDay(dayState.data))
    : null;
  const tiles = applyTilePrefs(buildTiles(data, today, granted, food?.kcal ?? null), hiddenTiles);
  const showRun = runs(type);
  const showLife = lifestyle(type);
  const missing: GatedPurpose[] = showLife
    ? ([
        !granted.nutrition_data ? "nutrition_data" : null,
        !granted.health_data ? "health_data" : null,
      ].filter(Boolean) as GatedPurpose[])
    : [];
  const todays = data.days.filter((d) => d.day === today);
  const executedToday =
    data.executed.find((e) => e.date === today)?.distanceKm ?? null;
  const raceName = (id: string | null) =>
    goals.races.find((r) => r.id === id)?.name;
  const steps = stepsWeek(goals, today);
  const showMood = showLife && Boolean(granted.health_data);
  const lastWeek = showRun
    ? lastWeekView({ ...data, goals }, today, Boolean(granted.health_data))
    : null;

  const firstRun = !firstRunSkipped && isFirstRun(data, food?.kcal.eaten ?? 0);

  return (
    <ConsentsProvider value={consents}>
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col">
          <p className="text-sm text-muted">
            {weekdayLong(today)}, {dayMonth(today)}
          </p>
          <h1 className={H1_CLASS}>{greeting}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {showLife && !wantFood ? (
            <ButtonLink href={MEAL_FOCUS_HREF} variant="secondary" size="sm">
              <Icon name="plus" size={16} />
              {t("dashboard.quick.meal")}
            </ButtonLink>
          ) : null}
          <ButtonLink
            href={`/app/dziennik${ADD_WORKOUT_HASH}`}
            variant="secondary"
            size="sm"
          >
            <Icon name="plus" size={16} />
            {t("dashboard.quick.workout")}
          </ButtonLink>
          {showRun && data.hasUpcomingPlan ? (
            <ButtonLink
              href={`/app/plan${FEELING_HASH}`}
              variant="secondary"
              size="sm"
            >
              {t("plan.adapt.open")}
            </ButtonLink>
          ) : null}
        </div>
      </header>

      <UpdatedLine updatedAt={loadedAt} onRefresh={reload} />

      {firstRun ? (
        <FirstRunCard
          userType={type}
          onDismiss={() => setFirstRunSkipped(true)}
        />
      ) : null}

      {/* Same two chips as on the phone Today; they only show where the nutrition day is open to the user. */}
      {wantFood ? <QuickLogRow ariaLabel={t("nutrition.quickLog.label")} actions={QUICK_LOG} /> : null}

      {firstRun ? <StrengthTodayCard readiness={readinessVerdict} /> : null}

      {firstRun ? null : (
        <>
          {/* Order by moment (ux-kierunek §5.1, decisions 78 and 102): state, plan, today; the rest below. */}
          {/* 1. State of the day: readiness (health consent and data only). */}
          {granted.health_data ? (
            <ReadinessCard
              days={goals.data.days}
              today={today}
              recentLoad={runLoadStatus(data.loadDays, today, strengthLoad)}
              plannedToday={plannedSessionToday(data.days, today)}
            />
          ) : null}

          {/* 2. Plan block: one change proposal at a time (break, missed, adherence) or the first-plan card. */}
          {showRun && data.hasUpcomingPlan ? (
            <BreakReturnCard
              today={today}
              onApplied={reload}
              onVisible={setBreakShown}
            />
          ) : null}

          {showRun && data.hasUpcomingPlan && !breakShown ? (
            <MissedCard today={today} notToday={readinessVerdict === "rest" || readinessVerdict === "easy"} onApplied={reload} onVisible={setMissedShown} />
          ) : null}

          {/* One proposal at a time: "move this session" and "run less this week" never stand together. */}
          {showRun && data.hasUpcomingPlan && !breakShown && !missedShown ? (
            <AdherenceCard today={today} onApplied={reload} />
          ) : null}

          {showRun && !data.hasUpcomingPlan ? <FirstPlanCard /> : null}

          {wantFood ? <TodayStatusStrip key={loadedAt ?? 0} repos={nutritionRepos} today={today} health={Boolean(granted.health_data)} /> : null}

          {wantFood ? <YesterdayNudgeCard repos={nutritionRepos} today={today} /> : null}

          {/* 3. Today: session and nutrition, the week next to it; strength session of the day. */}
          <div className="grid gap-4 wide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <TodayCard
              rows={showRun ? todays : []}
              athlete={data.athlete}
              executedKm={executedToday}
              raceName={raceName}
              weekHasPlan={data.days.length > 0}
              showWorkout={showRun}
              tomorrow={loadedAt !== null ? tomorrowPreview(data.upcomingDays, today, warsawHour(new Date(loadedAt))) : null}
              food={food}
              onAddWater={async (ml) => {
                await nutritionRepos.nutrition.addWater(today, ml);
                dayState.reload();
                reload();
              }}
              onChanged={reload}
            />
            {showRun ? (
              <RunWeekCard data={data} today={today} />
            ) : granted.health_data ? (
              <StepsWeekCard
                days={steps.days}
                target={steps.target}
                today={today}
              />
            ) : null}
          </div>

          <StrengthTodayCard />

          {/* "Nie chce mi się" belongs to today's session: directly under it (decision 108). */}
          {showRun ? <ReluctanceCard /> : null}

          {showRun ? <WeekStrip rows={data} /> : null}

          <div
            className={showMood ? "grid gap-4 wide:grid-cols-2" : "grid gap-4"}
          >
            <HabitsToday
              habits={goals.habits}
              today={today}
              onChanged={reload}
            />
            {showMood ? (
              <MoodCard goals={goals} today={today} onSaved={reload} />
            ) : null}
          </div>

          {/* Below: progress and look-backs, each opens its own screen; no accent buttons here. */}
          <GoalTiles tiles={tiles} missing={missing} />

          {lastWeek ? <LastWeekCard view={lastWeek} /> : null}

          {showRun ? <YearPromoCard today={today} /> : null}
        </>
      )}
    </ConsentsProvider>
  );
}
