import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { consentScopedDays } from "@wydolni/core/consent-scope";
import { grantedFrom } from "@wydolni/data/consents";
import { energyPicture } from "@wydolni/core/goal-plan";
import { monthDeltaParams, monthDeltas, monthStrength, monthWindows } from "@wydolni/core/month-deltas";
import { monthRecords } from "@wydolni/core/month-records";
import { patternsCard } from "@wydolni/core/patterns-card";
import { weightTrendCard, type WeightTrendCard } from "@wydolni/core/weight-trend-card";
import { trendsWeekDeltas, weekDeltaParams } from "@wydolni/core/week-deltas";
import { observationTextKey, observationTextParams, trendsLoggedDays, trendsObservations } from "@wydolni/core/week-observations";
import { WEEK_LOAD_INTAKE, weekLoadExportRows, weekLoadIntakeLine, weekLoadVsIntake } from "@wydolni/core/week-load-intake";
import { runnerForm } from "@wydolni/core/runner-form";
import { deltasForModules, observationAllowed, patternsForModules, trendsCardVisible, weekLoadColumns, weekTimeForModules, type TrendsCard } from "@wydolni/core/trends-modules";
import { strengthDaysFromLogs } from "@wydolni/core/strength-key-run";
import { strengthWeekLine, strengthWeeksTable } from "@wydolni/core/strength-weeks";
import { weekNoteKind } from "@wydolni/core/week-report";
import { type TrainingKind, weekTimeByKind } from "@wydolni/core/week-time";
import { currentHrZones } from "@wydolni/data/easy-share";
import { strengthDatedSessions, strengthLoadIn } from "@wydolni/data/strength-calendar";
import { strengthRepo } from "@/components/strength/data";
import { intakeVsWeight } from "@wydolni/core/intake-weight";
import { sleepBalance } from "@wydolni/core/sleep-balance";
import { restingHrBand } from "@wydolni/core/rhr-trend";
import { sleepConsistency } from "@wydolni/core/sleep-consistency";
import { volumeVsUsual } from "@wydolni/core/volume-vs-usual";
import { tdeeConfidence } from "@wydolni/core/adaptive-tdee";
import { TREND_METRICS, TREND_RANGES, type TrendMetric, type TrendRange, buildTrendSeries, comparePeriods, periodComparisonView, tdeeEstimateView, trendInsights, weeklyBarsLabel, weeklyBarsView, weeklyMeans } from "@wydolni/core/trends";
import { space } from "@wydolni/ui-tokens";
import { type MessageKey, t, tp } from "@wydolni/ui-tokens/i18n";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { store } from "@/lib/data";
import { useStrengthOn } from "@/lib/coaching";
import { useModules } from "@/lib/modules";
import { useOpenTrendsSections } from "@/lib/trends-sections";
import { EXTRA_LOAD_DAYS, readinessHistory, trendDaysToWellnessRows } from "@wydolni/core/readiness";
import { ReadinessHistoryStrip } from "@/components/goals/ReadinessHistoryStrip";
import { RunnerFormCards } from "@/components/goals/RunnerFormCards";
import { goalRepos, HISTORY_DAYS } from "@/components/goals/data";
import { WeekLoadIntakeCard } from "@/components/goals/WeekLoadIntakeCard";
import { WeekBars } from "@/components/goals/WeekBars";
import { LoadCard } from "@/components/journal/LoadCard";
import { WeekEffortCard } from "@/components/journal/WeekEffortCard";
import { WeekConsistencyCard } from "@/components/goals/WeekConsistencyCard";
import { WeekMissedCard } from "@/components/goals/WeekMissedCard";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { Chips, fmt } from "@/components/nutrition/parts";
import { SleepNightsStrip } from "@/components/ui/SleepNightsStrip";
import { dayLabel, dayMonth, durationLabel } from "@/components/plan/format";
import { repos as planRepos, useLocalData } from "@/components/plan/data";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { TextLink } from "@/components/ui/TextLink";
import { UpdatedLine } from "@/components/ui/UpdatedLine";

const activitiesRepo = createActivitiesRepo(store);

const TIME_KEYS = { run: "goals.trends.week.timeRun", strength: "goals.trends.week.timeStrength", other: "goals.trends.week.timeOther" } as const satisfies Record<TrainingKind, MessageKey>;

async function load(today: string, strengthOn: boolean) {
  const weekStart = startOfWeek(today);
  const monthFrom = monthWindows(today).previous.start;
  const [trends, goal, runs, planRows, activities, monthRuns, strength, strengthHistory, races, hrZones, strengthMonth, strengthWeek, strengthLoadRows] = await Promise.all([
    goalRepos.trends.load(addDays(today, -HISTORY_DAYS), today, today),
    goalRepos.goals.activeOf("weight"),
    planRepos.plan.executed(addDays(today, -(HISTORY_DAYS - 1)), today),
    planRepos.plan.listRange(weekStart, addDays(weekStart, 6)),
    activitiesRepo.list(),
    planRepos.plan.executedRuns(addDays(today, -400), today),
    // Strength sessions of the 8-week table, only with the module on; a failed read hides the column, not the screen.
    strengthOn
      ? strengthDatedSessions(store, addDays(weekStart, -7 * (WEEK_LOAD_INTAKE.weeks - 1)), addDays(weekStart, 6)).catch(() => null)
      : Promise.resolve(null),
    // Zapis serii — do obserwacji „ciężka siłownia dzień przed akcentem” (#2102).
    strengthRepo.history(),
    // Race days do not count as a long-run jump (#2186).
    planRepos.races.list(),
    currentHrZones(store, today),
    // Strength line of the month card, only with the module on; a failed read hides the line, not the screen.
    strengthOn ? strengthLoadIn(store, monthFrom, today).catch(() => null) : Promise.resolve(null),
    // Module sessions of this week for the training-time line; a failed read hides the line, not the screen.
    strengthOn ? strengthLoadIn(store, weekStart, today).catch(() => null) : [],
    // Module sessions as load for the readiness strip: 14 shown days + the 28-day load window of the earliest (as the Today card).
    strengthOn ? strengthLoadIn(store, addDays(today, -(14 + EXTRA_LOAD_DAYS - 2)), today).catch(() => null) : [],
  ]);
  const monthLift = strengthMonth
    ? monthStrength({
        today,
        module: strengthMonth,
        journal: activities
          .filter((a) => a.local_date >= monthFrom && a.local_date <= today)
          .map((a) => ({ date: a.local_date, durationS: a.duration_s ?? 0, sport: a.sport })),
      })
    : null;
  const strengthDays = strengthDaysFromLogs(strengthHistory.map((h) => ({ ...h.log, plannedRir: h.plannedRir }))).filter((d) => d.date >= addDays(today, -14));
  const journal = activities.map((a) => ({ date: a.local_date, sport: a.sport, durationS: a.duration_s ?? 0 }));
  const weekTime = strengthWeek && weekTimeByKind(journal, strengthWeek, weekStart);
  return { ...trends, runs, planRows, activities, monthRuns, strength, strengthDays, journal, weekTime, monthLift, raceDates: races.map((x) => x.race_date), hrZones, strengthLoadRows, weightTargetKg: goal && goal.direction !== "maintain" ? goal.target_value : null };
}

function forecastText(f: WeightTrendCard["forecast"], today: string): string | null {
  switch (f.kind) {
    case "none":
      return null;
    case "reached":
      return t("goals.trends.weightTrend.forecastReached");
    case "flat":
      return t("goals.trends.weightTrend.forecastFlat");
    case "away":
      return t("goals.trends.weightTrend.forecastAway");
    case "toofar":
      return t("goals.trends.weightTrend.forecastTooFar");
    case "date": {
      const date = today.slice(0, 4) === f.date.slice(0, 4) ? dayMonth(f.date) : `${dayMonth(f.date)} ${f.date.slice(0, 4)}`;
      return t("goals.trends.weightTrend.forecastDate", { kg: fmt(f.targetKg, 1), date });
    }
  }
}

/** Signed change text for the "start → now (change)" line under each chart. */
function signedChange(change: number, format: (v: number) => string): string {
  return `${change > 0 ? "+" : change < 0 ? "−" : ""}${format(Math.abs(change))}`;
}

const METRICS: { key: TrendMetric | "weightAvg"; title: () => string; format: (v: number) => string; digits: number; unit: () => string }[] = [
  { key: "weightAvg", title: () => t("goals.trends.weight"), format: (v) => `${fmt(v, 1)} ${t("goals.trends.unit.kg")}`, digits: 1, unit: () => t("goals.trends.unit.kg") },
  { key: "intakeKcal", title: () => t("goals.trends.kcal"), format: (v) => `${fmt(v, 0)} ${t("goals.trends.unit.kcal")}`, digits: 0, unit: () => t("goals.trends.unit.kcal") },
  { key: "steps", title: () => t("goals.trends.steps"), format: (v) => fmt(v, 0), digits: 0, unit: () => "" },
  { key: "sleepHours", title: () => t("goals.trends.sleep"), format: (v) => `${fmt(v, 1)} ${t("goals.trends.unit.h")}`, digits: 1, unit: () => t("goals.trends.unit.h") },
  { key: "rhr", title: () => t("goals.trends.rhr"), format: (v) => `${fmt(v, 0)} ${t("goals.trends.unit.bpm")}`, digits: 0, unit: () => t("goals.trends.unit.bpm") },
  { key: "hrv", title: () => t("goals.trends.hrv"), format: (v) => `${fmt(v, 0)} ${t("goals.trends.unit.ms")}`, digits: 0, unit: () => t("goals.trends.unit.ms") },
  { key: "mood", title: () => t("goals.trends.mood"), format: (v) => fmt(v, 1), digits: 1, unit: () => "" },
  { key: "energy", title: () => t("goals.trends.energy"), format: (v) => fmt(v, 1), digits: 1, unit: () => "" },
];

/** Trendy za zgodą na Dane o zdrowiu (waga, sen, RHR, HRV, samopoczucie). */
export default function TrendsRoute() {
  return (
    <ConsentGate purpose="health_data" screen>
      <TrendsScreen />
    </ConsentGate>
  );
}

/** Trendy (uproszczone): średnie tygodni każdego wskaźnika i zależności z danych. Kcal tylko ze zgodą żywieniową. */
function TrendsScreen() {
  // `chosen` = the saved choice (null = none saved: everything shows). Running-only and eating-only content follows it (#2170).
  const { chosen: modules } = useModules();
  const show = (card: TrendsCard) => trendsCardVisible(card, modules);
  const { on: strengthOn } = useStrengthOn();
  // Folded sections (#2169): the week notes are always open; the rest opens on tap and is remembered on this phone.
  const { open: openSections, toggle: toggleSection } = useOpenTrendsSections();
  const { data, today, failed, reload, refresh, refreshing, refreshFailed, updatedAt } = useLocalData((day) => load(day, strengthOn), strengthOn ? "strength" : "");
  const router = useRouter();
  const { states } = useConsents();
  const [weeks, setWeeks] = useState<TrendRange>(4);
  if (!data || !today || !states) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState shape="cards" />}
      </Screen>
    );
  }
  const days = consentScopedDays(data.days, grantedFrom(states));
  const readinessDays = readinessHistory(trendDaysToWellnessRows(days), today, 14, data.monthRuns.map((r) => ({ date: r.date, durationS: r.durationS })), data.strengthLoadRows ?? []);
  const tdeePicture = energyPicture(days, data.body, today).tdee;
  const formula = tdeePicture.formula;
  const tdeeView = tdeeEstimateView(tdeePicture);
  const tdeeTrust = tdeeConfidence(tdeePicture);
  const missingItems = [
    tdeePicture.missing.weighIns > 0 ? tp("goals.weight.missingWeighIns", tdeePicture.missing.weighIns) : null,
    tdeePicture.missing.intakeDays > 0 ? tp("goals.weight.missingIntake", tdeePicture.missing.intakeDays) : null,
    tdeePicture.missing.spanDays > 0 ? tp("goals.weight.missingSpan", tdeePicture.missing.spanDays) : null,
  ].filter((x): x is string => x !== null);
  const s = buildTrendSeries(days, { end: today, weeks, formulaTdee: formula, today });
  // Weight, sleep and the rest of the wellness part need at least one entry in the chosen range. A runner who only
  // imported runs still gets the running part.
  const { running: runningOn, nutrition: nutritionOn } = weekLoadColumns(modules);
  const hasMetrics = TREND_METRICS.some((m) => s.summary[m].count > 0);
  const form = show("runnerForm") ? runnerForm(data.monthRuns, today, data.hrZones) : null;
  if (!hasMetrics && !(runningOn && data.runs.length > 0)) {
    return (
      <Screen>
        <Card>
          <EmptyState icon="trends" text={t("goals.trends.empty")} action={<Button label={t("goals.trends.emptyAction")} onPress={() => router.push("/")} />} />
        </Card>
        <AppText variant="caption" tone="muted">
          {t("goals.disclaimer")}
        </AppText>
      </Screen>
    );
  }
  const insights = trendInsights(days.filter((d) => d.day >= s.days[0]!));
  const runDays = data.runs.map((e) => ({ date: e.date, distanceKm: e.distanceKm, durationS: e.durationS }));
  const volume = show("volumeVsUsual") ? volumeVsUsual(runDays.filter((r) => r.date >= addDays(today, -34)), today) : null;
  const weekObs = trendsObservations({
    days,
    runs: runDays,
    today,
    singleRuns: data.monthRuns,
    raceDates: data.raceDates,
    allow: (rule) => observationAllowed(rule, modules),
    ...(strengthOn
      ? { strengthDays: data.strengthDays, keyRuns: data.monthRuns.map((r) => ({ date: r.date, durationMin: r.durationS / 60, distanceKm: r.distanceKm, rpe: r.rpe })) }
      : {}),
  });
  const weekTime = weekTimeForModules(data.weekTime, modules);
  const gymWeek = data.strength ? strengthWeekLine(data.strength, data.journal, startOfWeek(today)) : null;
  const deltas = deltasForModules(trendsWeekDeltas({ days, runs: runDays, today }), modules);
  const months = deltasForModules(monthDeltas({ days, runs: runDays, today }), modules);
  const patterns = patternsForModules(patternsCard(days, runDays), modules);
  const records = show("monthRecords") ? monthRecords(data.monthRuns, today) : null;
  const best = records?.longestIsPersonalBest ? records.current : null;
  const sleep = sleepConsistency(days, today);
  const rhrBand = restingHrBand(days, today);
  const hasRhr = rhrBand.state !== "insufficient" || rhrBand.readings > 0 || rhrBand.latest !== undefined;
  const rhrRange = { low: rhrBand.low ?? 0, high: rhrBand.high ?? 0 };
  const balance = sleepBalance(days, today);
  const loadRows = show("weekLoadIntake") ? weekLoadVsIntake(days, runDays, today) : [];
  const strengthWeeks = data.strength && loadRows[0] ? strengthWeeksTable(data.strength, data.journal, loadRows[0].weekStart, loadRows.length) : null;
  const loadLine = runningOn && nutritionOn ? weekLoadIntakeLine(loadRows) : null;
  const intakeWeight = intakeVsWeight(days, today, tdeePicture.tdee);
  const weightCard = weightTrendCard({ days, today, formulaTdee: formula, targetKg: data.weightTargetKg });
  const forecast = forecastText(weightCard.forecast, today);
  const signed = (v: number, digits: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), digits)}`;
  const weightItems = [
    weightCard.missing.weighIns > 0 ? tp("goals.weight.missingWeighIns", weightCard.missing.weighIns) : null,
    weightCard.missing.intakeDays > 0 ? tp("goals.weight.missingIntake", weightCard.missing.intakeDays) : null,
    weightCard.missing.spanDays > 0 ? tp("goals.weight.missingSpan", weightCard.missing.spanDays) : null,
  ]
    .filter((x): x is string => x !== null)
    .join(", ");

  return (
    <Screen refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      <AppText tone="muted">{t("goals.trends.lead")}</AppText>
      {updatedAt !== null ? <UpdatedLine updatedAt={updatedAt} refreshFailed={refreshFailed} /> : null}
      <Chips
        label={t("goals.trends.range")}
        value={String(weeks)}
        options={TREND_RANGES.map((w) => ({ value: String(w), label: t("goals.trends.weeks", { count: w }) }))}
        onChange={(v) => setWeeks(Number(v) as TrendRange)}
      />
      <CollapsibleSection title={t("goals.trends.sections.week")} open locked onToggle={() => toggleSection("week")}>
        <Card>
          <AppText variant="title">{t("goals.trends.week.title")}</AppText>
          {weekObs.length > 0 ? (
            weekObs.map((o) => <AppText key={o.rule}>• {t(`nutrition.weekSummary.obs.${observationTextKey(o)}` as MessageKey, observationTextParams(o.params))}</AppText>)
          ) : (
            <AppText tone="muted">{t(weekNoteKind(weekObs, trendsLoggedDays({ days, runs: runDays, today })) === "quiet" ? "goals.trends.week.quiet" : "goals.trends.week.none")}</AppText>
          )}
          {weekTime ? (
            <AppText testID="week-time">
              {t("goals.trends.week.time", { parts: weekTime.map((k) => t(TIME_KEYS[k.kind], { time: durationLabel(k.minutes * 60) })).join(", ") })}
            </AppText>
          ) : null}
          {gymWeek ? (
            <AppText testID="week-strength">
              {t("goals.trends.week.strength", { done: gymWeek.done, planned: gymWeek.planned })}
              {gymWeek.sets > 0 ? t("goals.trends.week.strengthSets", { sets: gymWeek.sets }) : null}
            </AppText>
          ) : null}
          <AppText variant="caption" tone="muted">
            {t("goals.trends.week.note")}
          </AppText>
        </Card>
        {deltas.length > 0 ? (
          <Card>
            <AppText variant="title">{t("goals.trends.deltas.title")}</AppText>
            {deltas.map((d) => (
              <AppText key={d.key}>• {t(`goals.trends.deltas.${d.key}`, weekDeltaParams(d, fmt))}</AppText>
            ))}
            <AppText variant="caption" tone="muted">
              {t("goals.trends.deltas.note")}
            </AppText>
          </Card>
        ) : null}
        {show("weekConsistency") ? <WeekConsistencyCard planRows={data.planRows} runs={data.runs} today={today} /> : null}
        {show("weekMissed") ? <WeekMissedCard planRows={data.planRows} runs={data.runs} today={today} /> : null}
        {volume ? (
          <Card>
            <AppText variant="title">{t("goals.trends.volume.title")}</AppText>
            <AppText>{t(`goals.trends.volume.${volume.label}`, { pct: volume.pct, km: fmt(volume.km, 1), usual: fmt(volume.usualKm, 1) })}</AppText>
            <AppText variant="caption" tone="muted">
              {t("goals.trends.volume.basis", { usual: fmt(volume.usualKm, 1), count: volume.windows })}
            </AppText>
          </Card>
        ) : null}
      </CollapsibleSection>
      {form ? (
        <CollapsibleSection title={t("goals.trends.sections.form")} open={openSections.includes("form")} onToggle={() => toggleSection("form")}>
          <RunnerFormCards form={form} />
        </CollapsibleSection>
      ) : null}
      <ReadinessHistoryStrip history={readinessDays} />
      <CollapsibleSection title={t("goals.trends.sections.load")} open={openSections.includes("load")} onToggle={() => toggleSection("load")}>
        {loadLine ? (
          <Card testID="week-load-line">
            <AppText>{t("goals.trends.weekLoad.line", { km: fmt(loadLine.runKm, 1), minutes: loadLine.runMinutes, kcal: fmt(loadLine.avgKcal, 0), days: loadLine.kcalDays })}</AppText>
          </Card>
        ) : null}
        <WeekLoadIntakeCard rows={loadRows} exportRows={weekLoadExportRows(loadRows, days, data.monthRuns, today)} today={today} loadedAt={updatedAt} strength={strengthWeeks} columns={{ running: runningOn, nutrition: nutritionOn }} />
        <WeekEffortCard rows={data.activities} today={today} />
        <LoadCard rows={data.activities} today={today} />
        {months.length > 0 || data.monthLift || best ? (
          <Card testID="month-deltas">
            <AppText variant="title">{t("goals.trends.month.title")}</AppText>
            {months.map((d) => (
              <AppText key={d.key}>• {t(`goals.trends.month.${d.key}`, monthDeltaParams(d, fmt))}</AppText>
            ))}
            {best ? <AppText>• {t("goals.trends.month.best", { km: fmt(best.longestKm, 1), date: dayLabel(best.longestDate ?? today) })}</AppText> : null}
            {data.monthLift ? (
              <AppText testID="month-strength">
                •{" "}
                {t("goals.trends.month.strength", {
                  sessions: data.monthLift.sessions,
                  prev: data.monthLift.prevSessions,
                  time:
                    data.monthLift.trainingMinutes >= 60
                      ? t("goals.trends.month.timeHm", { hours: Math.floor(data.monthLift.trainingMinutes / 60), minutes: data.monthLift.trainingMinutes % 60 })
                      : t("goals.trends.month.timeM", { minutes: data.monthLift.trainingMinutes }),
                })}
              </AppText>
            ) : null}
            <AppText variant="caption" tone="muted">
              {t("goals.trends.month.note")}
            </AppText>
          </Card>
        ) : null}
      </CollapsibleSection>
      {hasMetrics ? (
        <>
          <CollapsibleSection title={t("goals.trends.sections.weight")} open={openSections.includes("weight")} onToggle={() => toggleSection("weight")}>
            <Card>
              <AppText variant="title">{t("goals.trends.weightTrend.title")}</AppText>
              {weightCard.status === "thin" ? (
                <AppText tone="muted">{t("goals.trends.weightTrend.thin", { items: weightItems || "—" })}</AppText>
              ) : (
                <>
                  {weightCard.trendKg !== null ? <AppText variant="number">{`${fmt(weightCard.trendKg, 1)} kg`}</AppText> : null}
                  {weightCard.weeklyChangeKg !== null ? <AppText>{t("goals.trends.weightTrend.weekly", { value: signed(weightCard.weeklyChangeKg, 2) })}</AppText> : null}
                  {weightCard.energy ? (
                    <AppText>
                      {t("goals.trends.weightTrend.energy", { kcal: fmt(weightCard.energy.kcal, 0), low: fmt(weightCard.energy.low, 0), high: fmt(weightCard.energy.high, 0) })}
                    </AppText>
                  ) : null}
                  {forecast ? <AppText>{forecast}</AppText> : null}
                  <AppText variant="caption" tone="muted">
                    {t("goals.trends.weightTrend.note")}
                  </AppText>
                </>
              )}
            </Card>
            {intakeWeight.show && show("intakeWeight") ? (
              <Card>
                <AppText variant="title">{t("goals.trends.intakeWeight.title")}</AppText>
                <AppText>
                  {`${t(`goals.trends.intakeWeight.${intakeWeight.intake}`, { gap: fmt(Math.abs(intakeWeight.gapKcal), 0) })} ${t(
                    intakeWeight.trend === "up" ? "goals.trends.intakeWeight.trendUp" : intakeWeight.trend === "down" ? "goals.trends.intakeWeight.trendDown" : "goals.trends.intakeWeight.trendFlat",
                  )} ${t(intakeWeight.consistent ? "goals.trends.intakeWeight.consistent" : "goals.trends.intakeWeight.mixed")}`}
                </AppText>
                {intakeWeight.partialLogging ? (
                  <AppText variant="caption" tone="muted">
                    {t("goals.trends.intakeWeight.partial", { logged: intakeWeight.loggedDays, window: intakeWeight.windowDays })}
                  </AppText>
                ) : null}
                <AppText variant="caption" tone="muted">
                  {t("goals.trends.intakeWeight.numbers", {
                    avg: fmt(intakeWeight.avgIntakeKcal, 0),
                    logged: intakeWeight.loggedDays,
                    window: intakeWeight.windowDays,
                    tdee: fmt(intakeWeight.tdeeKcal, 0),
                    trend: signed(intakeWeight.trendKgPerWeek, 2),
                    weighIns: intakeWeight.weighIns,
                  })}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {t("goals.trends.intakeWeight.note")}
                </AppText>
              </Card>
            ) : null}
            {show("energyExpenditure") ? (
              <Card>
                <AppText variant="title">{t("goals.trends.tdeeCard.title")}</AppText>
                {tdeeView.state === "estimate" ? (
                  <>
                    <AppText variant="number">{t("goals.trends.tdeeCard.value", { value: fmt(tdeeView.value as number, 0) })}</AppText>
                    <AppText variant="caption" tone="muted">
                      {t(`goals.weight.source.${tdeeView.source}` as MessageKey)}
                      {tdeeView.low !== null && tdeeView.high !== null
                        ? ` · ${t("goals.weight.tdeeRange", { low: fmt(tdeeView.low, 0), high: fmt(tdeeView.high, 0) })}`
                        : ""}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      {t(`goals.weight.confidence.${tdeeTrust.level}` as MessageKey)}
                      {tdeeTrust.moreDays > 0 ? ` · ${tp("goals.weight.confidence.moreDays", tdeeTrust.moreDays)}` : ""}
                    </AppText>
                  </>
                ) : (
                  <AppText tone="muted">{t("goals.trends.tdeeCard.notEnough")}</AppText>
                )}
                {(tdeeView.source === "formula" || tdeeView.source === "none") && missingItems.length > 0 ? (
                  <AppText variant="caption" tone="muted">
                    {t("goals.weight.missing", { items: missingItems.join(", ") })}
                  </AppText>
                ) : null}
                <AppText variant="caption" tone="muted">
                  {t("goals.trends.tdeeCard.note")}
                </AppText>
              </Card>
            ) : null}
          </CollapsibleSection>
          <CollapsibleSection title={t("goals.trends.sections.sleep")} open={openSections.includes("sleep")} onToggle={() => toggleSection("sleep")}>
            {sleep ? (
              <Card>
                <AppText variant="title">{t("goals.trends.sleepConsistency.title")}</AppText>
                <AppText>
                  {t("goals.trends.sleepConsistency.line", { avg: fmt(sleep.averageHours, 1), nights: sleep.nights, spread: sleep.spreadMinutes })}
                </AppText>
                {sleep.shorterNights && sleep.usualHours !== null ? (
                  <AppText>{t("goals.trends.sleepConsistency.shorter", { count: sleep.shorterNights, usual: fmt(sleep.usualHours, 1) })}</AppText>
                ) : null}
                {balance ? (
                  <AppText testID="sleep-balance">
                    {t("goals.trends.sleepConsistency.balance", {
                      diff: `${balance.balanceHours > 0 ? "+" : balance.balanceHours < 0 ? "−" : ""}${fmt(Math.abs(balance.balanceHours), 1)}`,
                      usual: fmt(balance.targetHours, 1),
                    })}
                  </AppText>
                ) : null}
                {balance ? <SleepNightsStrip balance={balance} today={today} /> : null}
                <AppText variant="caption" tone="muted">
                  {t("goals.trends.sleepConsistency.note")}
                </AppText>
              </Card>
            ) : (
              <Card testID="sleep-consistency-empty">
                <AppText variant="title">{t("goals.trends.sleepConsistency.emptyTitle")}</AppText>
                <AppText>{t("goals.trends.sleepConsistency.empty")}</AppText>
                <TextLink label={t("goals.trends.sleepConsistency.emptyLink")} onPress={() => router.push("/kalendarz")} />
              </Card>
            )}
            {hasRhr ? (
              <Card testID="rhr-band">
                <AppText variant="title">{t("goals.trends.rhrBand.title")}</AppText>
                {rhrBand.state === "insufficient" ? (
                  <AppText tone="muted">{tp("goals.trends.rhrBand.notEnough", rhrBand.missing)}</AppText>
                ) : (
                  <>
                    <AppText>
                      {rhrBand.state === "above"
                        ? tp("goals.trends.rhrBand.above", rhrBand.daysAbove, rhrRange)
                        : rhrBand.state === "below"
                          ? tp("goals.trends.rhrBand.below", rhrBand.daysBelow, rhrRange)
                          : t("goals.trends.rhrBand.within", rhrRange)}
                    </AppText>
                    {rhrBand.latest && rhrBand.usual !== undefined ? (
                      <AppText>{t("goals.trends.rhrBand.latest", { bpm: rhrBand.latest.bpm, usual: rhrBand.usual })}</AppText>
                    ) : null}
                  </>
                )}
                <AppText variant="caption" tone="muted">
                  {t("goals.trends.rhrBand.note")}
                </AppText>
              </Card>
            ) : null}
          </CollapsibleSection>
          <CollapsibleSection title={t("goals.trends.sections.patterns")} open={openSections.includes("patterns")} onToggle={() => toggleSection("patterns")}>
            <Card>
              <AppText variant="title">{t("goals.trends.insights")}</AppText>
              {insights.length > 0 ? insights.map((i) => <AppText key={i.code}>• {i.message}</AppText>) : <AppText tone="muted">{t("goals.trends.insightsNone")}</AppText>}
              <AppText variant="caption" tone="muted">
                {t("goals.trends.insightsNote")}
              </AppText>
            </Card>
            <Card>
              <AppText variant="title">{t("goals.trends.patterns.title")}</AppText>
              {patterns.map((p) => (
                <View key={p.kind} style={{ gap: space.xs }}>
                  <AppText variant="label">{t(`goals.trends.patterns.${p.kind}.title`)}</AppText>
                  <AppText>
                    {p.state === "insufficient"
                      ? t("goals.trends.patterns.notEnough", { n: p.n, min: p.minPairs })
                      : p.state === "none" || p.strength === null || p.direction === "none"
                        ? t("goals.trends.patterns.none", { n: p.n })
                        : t(`goals.trends.patterns.${p.kind}.${p.direction}${p.strength === "strong" ? "Strong" : "Moderate"}`)}
                  </AppText>
                  {p.state === "shown" && p.shortSpan ? (
                    <AppText variant="caption" tone="muted">
                      {t("goals.trends.patterns.short")}
                    </AppText>
                  ) : null}
                </View>
              ))}
              <AppText variant="caption" tone="muted">
                {t("goals.trends.patterns.note")}
              </AppText>
            </Card>
          </CollapsibleSection>
          <CollapsibleSection title={t("goals.trends.sections.charts")} open={openSections.includes("charts")} onToggle={() => toggleSection("charts")}>
            {METRICS.filter((m) => m.key !== "intakeKcal" || show("kcalChart")).map((m) => {
              const values = m.key === "weightAvg" ? s.weightAvg7 : s.values[m.key];
              const summary = m.key === "weightAvg" ? s.summary.weightKg : s.summary[m.key];
              const weekly = weeklyMeans(values);
              const barsView = weeklyBarsView(weekly);
              const view = periodComparisonView(comparePeriods(days, m.key === "weightAvg" ? "weightKg" : m.key, { end: today, weeks }), m.digits);
              const comparison =
                view === null
                  ? null
                  : view.kind === "same"
                    ? t("goals.trends.vsPreviousSame", { count: weeks })
                    : t("goals.trends.vsPrevious", { value: `${signed(view.delta, m.digits)} ${m.unit()}`.trim(), count: weeks });
              return (
                <Card key={m.key}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: space.sm }}>
                    <AppText variant="label" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 120 }}>
                      {m.title()}
                    </AppText>
                    {summary.average !== null ? <AppText variant="number">{t("goals.trends.average", { value: m.format(summary.average) })}</AppText> : null}
                  </View>
                  {summary.count > 0 ? (
                    <WeekBars
                      values={weekly}
                      label={weeklyBarsLabel(weekly, {
                        format: m.format,
                        noData: "–",
                        item: (n, value) => `${n}: ${value}`,
                        whole: (weeks) => `${m.title()}: ${weeks}`,
                      })}
                    />
                  ) : (
                    <AppText tone="muted">{t("goals.trends.noData")}</AppText>
                  )}
                  {summary.count > 0 && barsView.first !== null && barsView.last !== null && barsView.change !== null ? (
                    <AppText variant="caption" tone="muted">
                      {t("goals.trends.startNow", { start: m.format(barsView.first), now: m.format(barsView.last), change: signedChange(barsView.change, m.format) })}
                      {barsView.flat ? ` · ${t("goals.trends.flatNote")}` : ""}
                    </AppText>
                  ) : null}
                  {comparison ? (
                    <AppText variant="caption" tone="muted" testID={`trend-compare-${m.key}`}>
                      {comparison}
                    </AppText>
                  ) : null}
                  {m.key === "weightAvg" && s.weightAvgChangeKg !== null ? (
                    <AppText variant="caption" tone="muted">
                      {t("goals.trends.change", { value: `${s.weightAvgChangeKg > 0 ? "+" : s.weightAvgChangeKg < 0 ? "−" : ""}${fmt(Math.abs(s.weightAvgChangeKg), 1)} kg` })}
                    </AppText>
                  ) : null}
                </Card>
              );
            })}
          </CollapsibleSection>
        </>
      ) : (
        <Card>
          <EmptyState icon="trends" text={t("goals.trends.emptyWellness")} action={<Button label={t("goals.trends.emptyAction")} onPress={() => router.push("/")} />} />
        </Card>
      )}
      {runningOn ? <TextLink label={t("journal.year.open")} onPress={() => router.push("/rok")} /> : null}
      <AppText variant="caption" tone="muted">
        {t("goals.disclaimer")}
      </AppText>
    </Screen>
  );
}
