import { useEffect, useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { isFirstRun } from "@wydolni/core/first-run";
import { createConsentsRepo } from "@wydolni/data/consents";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { store } from "@/lib/data";
import { HRV_TREND } from "@wydolni/core/signal-baseline";
import { addDays, daysBetween, weekDates } from "@wydolni/core/calendar";
import { formatKm, formatTimeRange, parseWorkKm, weekNumbers } from "@wydolni/core/plan-week";
import { formatPace } from "@wydolni/core/time";
import { lastWeekRecapView, lastWeekStart, streakExplainer, streakShieldNote, streakSummary, weekRecap, type RecapDay } from "@wydolni/core/week-recap";
import { raceCountdownShareText, weekShareCard, weekShareText } from "@wydolni/core/week-share";
import { catalogCodeFromId, planDayHeadline, planDayKm } from "@wydolni/data/plan";
import { tomorrowPreview } from "@wydolni/core/plan-tomorrow";
import { warsawHour } from "@wydolni/core/activity-model";
import { TomorrowLine } from "@/components/plan/TomorrowLine";
import { raceKm } from "@wydolni/data/races";
import { streakExplainText, t, tp } from "@wydolni/ui-tokens/i18n";
import { athleteBasis, loadAthlete, predictionFor, repos, useLocalData } from "@/components/plan/data";
import { dayLabel, dayMonth, weekdayLong } from "@/components/plan/format";
import { LastWeekCard } from "@/components/plan/LastWeekCard";
import { sharePlanWeekIcs } from "@/components/plan/exportPlanIcs";
import { useStrengthOn } from "@/lib/coaching";
import { GymInviteCard } from "@/components/strength/GymInviteCard";
import { AdherenceCard } from "@/components/plan/AdherenceCard";
import { BreakReturnCard } from "@/components/plan/BreakReturnCard";
import { MissedStrengthCard } from "@/components/strength/MissedStrengthCard";
import { StrengthTodayCard, strengthStateOn } from "@/components/strength/StrengthTodayCard";
import { useStrengthLoad } from "@/components/strength/useStrengthLoad";
import { TodayFoodCard } from "@/components/nutrition/TodayFoodCard";
import { YesterdayNudgeCard } from "@/components/nutrition/YesterdayNudgeCard";
import { EXTRA_LOAD_DAYS, readinessView } from "@wydolni/core/readiness";
import { runLoadStatus } from "@wydolni/core/training-load";
import { daysSinceWeighIns, hasOpenRunLog, keepsFoodDiary, todayActions, todaySession, weighInDue } from "@wydolni/core/today-focus";
import { LAST_HARD_SESSION_DAYS, lastHardSession } from "@wydolni/core/last-hard-session";
import { TodayPrimaryAction } from "@/components/plan/TodayPrimaryAction";
import { ReadinessCard } from "@/components/plan/ReadinessCard";
import { MoodCard } from "@/components/plan/MoodCard";
import { StepsWeekCard } from "@/components/plan/StepsWeekCard";
import { ShareTextButton } from "@/components/plan/ShareTextButton";
import { YearPromoCard } from "@/components/journal/YearPromoCard";
import { ReluctanceCard } from "@/components/plan/ReluctanceCard";
import { FirstRunCard, readFirstRunDismissed } from "@/components/plan/FirstRunCard";
import { isRaceDay, PlanDayItem } from "@/components/plan/PlanDayItem";
import { RunNote } from "@/components/plan/RunNote";
import { asksRunNote, loggedRunRowId } from "@wydolni/core/run-note";
import { Badge } from "@/components/ui/Badge";
import { Row } from "@/components/ui/Row";
import { Stat } from "@/components/ui/Stat";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { EmptyState } from "@/components/ui/EmptyState";
import { BigNumber } from "@/components/ui/BigNumber";
import { ProgressMeter } from "@/components/ui/ProgressMeter";
import { TextLink } from "@/components/ui/TextLink";
import { FromCoachCard } from "@/components/coach/FromCoachCard";
import { WeekStrip } from "@/components/plan/WeekStrip";
import { Icon } from "@/components/ui/Icon";
import { QuickLogRow } from "@/components/ui/QuickLogRow";
import { Screen } from "@/components/ui/Screen";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { RefreshStatus } from "@/components/ui/RefreshStatus";
import { useAppTheme } from "@/theme";

const nutrition = createNutritionRepo(store);
const wellness = createWellnessRepo(store);
const consents = createConsentsRepo(store);

async function load(today: string) {
  const week = weekDates(today);
  // Readiness uses sleep / resting HR / HRV: health data, shown only with the health consent.
  const health = await consents.isGranted("health_data");
  const lastStart = lastWeekStart(today);
  // The food diary and the weigh-in (entered on the Food screen) need the nutrition consent.
  const food = await consents.isGranted("nutrition_data");
  const [strength, recentMeals, athlete, days, executed, upcoming, history, recent, futurePlan, mealsToday, wellnessRows, lastDays, sessions] = await Promise.all([
    // Optional: without it the primary button just never points at strength.
    strengthStateOn(today).catch(() => "none" as const),
    food ? nutrition.mealsBetween(addDays(today, -7), today) : Promise.resolve([]),
    loadAthlete(today),
    repos.plan.listRange(week[0]!, week[6]!),
    repos.plan.executed(week[0]!, week[6]!),
    repos.races.upcoming(today),
    repos.races.calibrationHistory(),
    // Pół roku wstecz wystarcza, żeby policzyć serię tygodni z bieganiem.
    repos.plan.executed(addDays(week[0]!, -26 * 7), week[6]!),
    repos.plan.listRange(today, addDays(today, 120)),
    nutrition.mealsForDay(today),
    // 45 days: the last-week recap compares with a 28-day baseline before that week (up to 13 days back).
    // 67 dni: zakres HRV (60 dni przed oknem 7 dni, #2109) — wcześniej 45.
    health ? wellness.range(addDays(today, -(HRV_TREND.bandDays + HRV_TREND.days)), today) : Promise.resolve(null),
    repos.plan.listRange(lastStart, addDays(lastStart, 6)),
    // Sessions of the last days for the "last hard session" line on the readiness card (health consent only, as the card).
    health ? repos.plan.recentSessions(addDays(today, -LAST_HARD_SESSION_DAYS - 1), today).catch(() => []) : Promise.resolve([]),
  ]);
  return {
    athlete,
    days,
    executed,
    upcoming,
    history,
    activeDates: recent.map((e) => e.date),
    pastExecuted: recent,
    loadDays: recent.map((e) => ({ date: e.date, durationS: e.durationS })),
    hasUpcomingPlan: futurePlan.length > 0,
    upcomingDays: futurePlan,
    wellnessRows,
    lastHard: lastHardSession(sessions, new Date()),
    lastDays,
    kcalToday: mealsToday.reduce((sum, m) => sum + (m.kcal ?? 0), 0),
    strength,
    food: food ? { mealDays: recentMeals.map((m) => m.day), mealTypes: mealsToday.map((m) => m.meal_type) } : null,
  };
}

export default function TodayScreen() {
  const { c } = useAppTheme();
  const { data, today, failed, reload, refresh, refreshing, refreshFailed, updatedAt } = useLocalData(load);
  const strengthLoad = useStrengthLoad(EXTRA_LOAD_DAYS);
  const [firstRunSkipped, setFirstRunSkipped] = useState<boolean | null>(null);
  const [streakHelpOpen, setStreakHelpOpen] = useState(false);
  const [breakShown, setBreakShown] = useState(false);
  const [icsNote, setIcsNote] = useState<string | null>(null);
  const { on: strengthOn } = useStrengthOn();
  useEffect(() => {
    readFirstRunDismissed().then(setFirstRunSkipped, () => setFirstRunSkipped(false));
  }, []);
  if (!data || !today) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState />}
      </Screen>
    );
  }
  const todays = data.days.filter((d) => d.day === today);
  const doneToday = data.executed.find((e) => e.date === today);
  // The run still ahead today, as on the web Today card: race days, finished or skipped days and a run already in the journal are not judged.
  const sessionRows = todays.map((d) => ({ status: d.status, race: isRaceDay(d), id: d.id, plannedKm: planDayKm(d) }));
  const runLogged = hasOpenRunLog(sessionRows, doneToday);
  const runRowId = loggedRunRowId(sessionRows, doneToday);
  const plannedRow = runLogged ? undefined : todays.find((d) => d.status === "planned" && d.catalog_unit_id !== null);
  const plannedToday = plannedRow ? { kind: "run" as const, unit: catalogCodeFromId(plannedRow.catalog_unit_id) } : null;
  const tomorrow = updatedAt !== null ? tomorrowPreview(data.upcomingDays, today, warsawHour(new Date(updatedAt))) : null;
  const icsCandidates = todays.filter((d) => !isRaceDay(d) && !doneToday);
  const next = data.upcoming[0];
  const prediction = next ? predictionFor(next, athleteBasis(data.athlete.zonesRow), data.history) : null;
  const n = weekNumbers(
    data.days.map((d) => ({
      date: d.day,
      unit: catalogCodeFromId(d.catalog_unit_id),
      distanceKm: planDayKm(d),
      kind: isRaceDay(d) ? ("race" as const) : ("run" as const),
      work: parseWorkKm(d.intensity),
      status: d.status,
    })),
    data.executed,
  );

  const planByDay = new Map<string, { distanceKm: number; durationS: number; skipped: boolean }>();
  for (const d of data.days) {
    const cur = planByDay.get(d.day);
    planByDay.set(d.day, {
      distanceKm: (cur?.distanceKm ?? 0) + planDayKm(d),
      durationS: (cur?.durationS ?? 0) + (d.planned_duration_s ?? 0),
      skipped: d.status === "skipped" && (cur?.skipped ?? true),
    });
  }
  const executedByDay = new Map(data.executed.map((e) => [e.date, e]));
  const recap = weekRecap(
    weekDates(today).map((date) => ({
      date,
      planned: planByDay.get(date) ?? null,
      done: executedByDay.get(date) ?? null,
    })),
    today,
  );
  const lastStart = lastWeekStart(today);
  const lastPlanned = new Map<string, { distanceKm: number; durationS: number; skipped: boolean }>();
  for (const d of data.lastDays) {
    const cur = lastPlanned.get(d.day);
    lastPlanned.set(d.day, {
      distanceKm: (cur?.distanceKm ?? 0) + planDayKm(d),
      durationS: (cur?.durationS ?? 0) + (d.planned_duration_s ?? 0),
      skipped: d.status === "skipped" && (cur?.skipped ?? true),
    });
  }
  const pastByDay = new Map(data.pastExecuted.map((e) => [e.date, e]));
  const lastRecapDays: RecapDay[] = Array.from({ length: 7 }, (_, i) => addDays(lastStart, i)).map((date) => ({
    date,
    planned: lastPlanned.get(date) ?? null,
    done: pastByDay.get(date) ?? null,
  }));
  const weekBeforeStart = addDays(lastStart, -7);
  const lastWeek = lastWeekRecapView({
    today,
    days: lastRecapDays,
    weekBeforeKm: data.pastExecuted.filter((e) => e.date >= weekBeforeStart && e.date < lastStart).reduce((sum, e) => sum + e.distanceKm, 0),
    activeDates: data.activeDates,
    wellness: data.wellnessRows,
  });
  const streak = streakSummary(data.activeDates, today);
  const streakHelp = streakExplainer(streak);
  const weekCard = weekShareCard(recap, streak.kind === "running" ? streak.weeks : 0);
  const raceShareText = next ? raceCountdownShareText(daysBetween(today, next.race_date)) : null;
  const weekHasData = data.days.length > 0 || data.executed.length > 0;

  const firstRun = firstRunSkipped === false && isFirstRun(data, data.kcalToday);
  const mode = data.athlete.profile?.user_type ?? "both";
  // Werdykt gotowości (tylko ze zgodą na dane o zdrowiu) — karta siłowni dodaje podpowiedź przy ciężkiej sesji (#2115).
  const readinessToday = data.wellnessRows ? readinessView(data.wellnessRows, today, runLoadStatus(data.loadDays, today)) : null;
  const readinessVerdict = readinessToday?.kind === "ready" ? readinessToday.verdict : null;

  // The one primary button (#2422), from the same core rule as the web panel.
  const running = mode !== "lifestyle";
  const session = running
    ? todaySession(todays.map((d) => ({ status: d.status, race: isRaceDay(d) })), data.days.length > 0)
    : "none";
  const open = todays.filter((d) => d.status === "planned");
  const nextOpen = (session === "race" ? open.find(isRaceDay) : open[0]) ?? null;
  const hour = updatedAt !== null ? warsawHour(new Date(updatedAt)) : null;
  const primary = firstRun
    ? null
    : todayActions({
        hour,
        running,
        session,
        runLogged,
        verdict: readinessVerdict,
        hasPlan: data.hasUpcomingPlan,
        strength: strengthOn ? data.strength : "none",
        food: data.food ? { keepsDiary: keepsFoodDiary(data.food.mealDays, today), mealTypes: data.food.mealTypes } : null,
        weighInDue: data.food !== null && weighInDue(daysSinceWeighIns((data.wellnessRows ?? []).map((w) => ({ day: w.day, weightKg: w.weight_kg })), today)),
      }).primary;

  // Plan block (§5.1 point 2): one change proposal at a time, today's session, "Nie chce mi się" right under it (108).
  const planBlock = (
    <>
      <BreakReturnCard today={today} onApplied={reload} onVisible={setBreakShown} />
      {breakShown ? null : <AdherenceCard today={today} onApplied={reload} />}
      <Card>
        <AppText variant="title">{t("plan.today.planned")}</AppText>
        {todays.length > 0 ? (
          todays.map((row) => (
            <View key={row.id} style={{ gap: space.xs }}>
              <PlanDayItem
                row={row}
                athlete={data.athlete}
                executedKm={doneToday && row.id === runRowId ? doneToday.distanceKm : null}
                raceName={data.upcoming.find((r) => r.id === row.race_id)?.name}
                onChanged={reload}
                hideDone={primary === "confirm" && row.id === nextOpen?.id}
              />
              {asksRunNote({ status: row.status, ran: row.id === runRowId }) ? <RunNote row={row} onChanged={reload} /> : null}
            </View>
          ))
        ) : (
          <EmptyState
            icon="today"
            text={data.days.length > 0 ? t("plan.today.rest") : t("plan.today.noPlan")}
            action={<Button label={t("plan.today.openPlan")} variant="secondary" onPress={() => router.navigate("/plan")} />}
          />
        )}
        {tomorrow ? <TomorrowLine preview={tomorrow} t10k={data.athlete.zones.t10k} raceName={(id) => data.upcoming.find((r) => r.id === id)?.name} /> : null}
        {icsCandidates.length > 0 ? (
          <TextLink
            label={t("plan.today.icsShare")}
            variant="label"
            onPress={async () => {
              const result = await sharePlanWeekIcs(icsCandidates, { from: today, to: today }, { strength: strengthOn });
              setIcsNote(
                result.kind === "empty"
                  ? t("plan.today.icsEmpty")
                  : result.kind === "unavailable"
                    ? t("plan.week.ics.unavailable")
                    : result.kind === "error"
                      ? t("plan.week.ics.error")
                      : null,
              );
            }}
          />
        ) : null}
        {icsNote ? <ErrorText>{icsNote}</ErrorText> : null}
      </Card>
      <ReluctanceCard />
      <MissedStrengthCard />
      <StrengthTodayCard readiness={readinessVerdict} />
    </>
  );
  // Food block (§5.1 point 3): yesterday's nudge, the quick-log row, today's food card.
  const foodBlock = (
    <>
      <YesterdayNudgeCard today={today} />
      <QuickLogRow
        accessibilityLabel={t("nutrition.quickLog.label")}
        actions={[
          { key: "meal", label: t("nutrition.quickLog.meal"), icon: <Icon name="nutrition" size={18} color={c.food} />, onPress: () => router.navigate("/zywienie?focus=meal") },
          { key: "water", label: t("nutrition.quickLog.water"), icon: <Icon name="water" size={18} color={c.body} />, onPress: () => router.navigate("/zywienie?focus=water") },
        ]}
      />
      <TodayFoodCard today={today} />
    </>
  );

  return (
    <Screen refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      <View style={{ gap: space.xs }}>
        <AppText variant="label" tone="muted">
          {weekdayLong(today)}, {dayMonth(today)}
        </AppText>
        {updatedAt !== null ? <RefreshStatus updatedAt={updatedAt} refreshFailed={refreshFailed} /> : null}
      </View>
      {firstRun ? <FirstRunCard userType={mode} onDismiss={() => setFirstRunSkipped(true)} /> : null}
      <FromCoachCard />
      {/* Order by moment (ux-kierunek §5.1, #2160, as on the web home #925): state, plan, food, then the rest. */}
      {data.wellnessRows ? <ReadinessCard rows={data.wellnessRows} today={today} recentLoad={runLoadStatus(data.loadDays, today, strengthLoad)} plannedToday={plannedToday} lastHard={data.lastHard} /> : null}
      {primary ? (
        <TodayPrimaryAction
          kind={primary}
          hour={hour}
          sessionName={nextOpen ? planDayHeadline(nextOpen, data.upcoming.find((r) => r.id === nextOpen.race_id)?.name).text : null}
          raceId={nextOpen?.race_id ?? null}
          onConfirm={async () => {
            if (!nextOpen) return;
            await repos.plan.setStatus(nextOpen.id, "done");
            reload();
          }}
        />
      ) : null}
      {/* Lifestyle mode: the meal is the primary action (decision 70), so food comes before the plan. */}
      {mode === "lifestyle" ? foodBlock : planBlock}
      {mode === "lifestyle" ? planBlock : foodBlock}
      <Card>
        <AppText variant="title">{t("plan.today.week")}</AppText>
        <WeekStrip today={today} days={weekDates(today).map((date) => ({ date, planned: planByDay.has(date), done: executedByDay.has(date) || data.days.some((d) => d.day === date && d.status === "done") }))} />
        {n.plannedKm > 0 ? (
          <ProgressMeter domain="move" value={n.doneKm} target={n.plannedKm} label={`${t("plan.week.doneKm")}: ${formatKm(n.doneKm)} km, ${t("plan.week.plannedKm")}: ${formatKm(n.plannedKm)} km`}>
            <BigNumber value={formatKm(n.doneKm)} unit={`/ ${formatKm(n.plannedKm)} km`} />
          </ProgressMeter>
        ) : (
          <Stat size="card" label={t("plan.week.doneKm")} value={formatKm(n.doneKm)} unit="km" />
        )}
        <Row>
          <Stat grid label={t("plan.week.sessions")} value={t("plan.week.sessionsValue", { done: n.doneSessions, total: n.sessions })} />
          <Stat grid label={t("plan.week.quality")} value={String(n.quality)} />
        </Row>
        {weekHasData ? (
          <>
            {recap.compliancePct !== null ? <AppText tone="muted">{t("plan.today.weekCompliance", { pct: recap.compliancePct })}</AppText> : null}
            {streak.kind === "running" ? <AppText tone="muted">{tp("plan.today.streak", streak.weeks)}</AppText> : null}
            {streak.kind === "running" && streakShieldNote(streak) === "ready" ? <AppText tone="muted">{t("plan.today.streakShieldReady")}</AppText> : null}
            {streak.kind === "running" && streakShieldNote(streak) === "used" ? <AppText tone="muted">{t("plan.today.streakShieldUsed", { count: streak.shieldsUsed })}</AppText> : null}
            {streak.kind === "comeback" ? <AppText tone="muted">{t("plan.today.streakComeback")}</AppText> : null}
            {weekCard ? <ShareTextButton label={t("plan.today.shareWeek")} text={weekShareText(weekCard)} /> : null}
            {streakHelp ? (
              <>
                <Button
                  label={t("dashboard.tiles.streak.explain.action")}
                  variant="ghost"
                  onPress={() => setStreakHelpOpen((open) => !open)}
                  accessibilityState={{ expanded: streakHelpOpen }}
                />
                {streakHelpOpen ? (
                  <View accessibilityRole="summary" style={{ gap: space.xs }}>
                    <AppText variant="title">{t("dashboard.tiles.streak.explain.title")}</AppText>
                    {streakHelp.lines.map((line) => (
                      <AppText key={line} tone="muted">{streakExplainText(line, streakHelp.shieldEvery)}</AppText>
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}
          </>
        ) : (
          <AppText tone="muted">{t("plan.today.weekEmpty")}</AppText>
        )}
      </Card>
      <Card>
        <AppText variant="title">{t("plan.today.nextRace")}</AppText>
        {next ? (
          <>
            <Row>
              <AppText variant="label">{next.name}</AppText>
              <Badge tone={next.priority === "A" ? "accent" : "neutral"}>{next.priority}</Badge>
            </Row>
            <AppText variant="numberLarge">
              {daysBetween(today, next.race_date) === 0 ? t("plan.today.raceToday") : tp("plan.today.countdown", daysBetween(today, next.race_date))}
            </AppText>
            <AppText tone="muted">
              {dayLabel(next.race_date)} · {formatKm(raceKm(next), 2)} km
            </AppText>
            {raceShareText ? <ShareTextButton label={t("plan.today.shareRace")} text={raceShareText} /> : null}
            {prediction ? (
              <AppText>
                {t("races.card.prediction")}: {formatTimeRange(prediction.range)} ·{" "}
                {t("plan.today.targetPace", { pace: formatPace(prediction.targetS / raceKm(next)) })}
              </AppText>
            ) : null}
          </>
        ) : (
          <EmptyState
            icon="races"
            text={t("plan.today.noRace")}
            action={<Button label={t("plan.today.addRace")} variant="secondary" onPress={() => router.navigate("/starty")} />}
          />
        )}
      </Card>
      {data.hasUpcomingPlan ? <GymInviteCard /> : null}
      {data.wellnessRows ? <MoodCard today={today} /> : null}
      {data.wellnessRows ? <StepsWeekCard today={today} /> : null}
      {lastWeek ? <LastWeekCard view={lastWeek} onOpenPlan={() => router.navigate("/plan")} /> : null}
      {data.athlete.zones.t10k === null ? (
        <Card>
          <AppText>{t("plan.today.profileHint")}</AppText>
          <Button label={t("plan.today.openProfile")} variant="secondary" onPress={() => router.navigate("/wiecej/profil")} />
        </Card>
      ) : null}
      {mode !== "lifestyle" && (today.slice(5, 7) === "12" || today.slice(5, 7) === "01") ? <YearPromoCard today={today} /> : null}
    </Screen>
  );
}
