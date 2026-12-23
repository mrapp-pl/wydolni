"use client";

import { useState } from "react";
import { addDays, formatDayLabel, startOfWeek, weekdayShort } from "@wydolni/core/calendar";
import { consentScopedDays } from "@wydolni/core/consent-scope";
import { grantedFrom } from "@wydolni/data/consents";
import { energyPicture } from "@wydolni/core/goal-plan";
import { weightTrendCard } from "@wydolni/core/weight-trend-card";
import { intakeVsWeight } from "@wydolni/core/intake-weight";
import { patternsCard } from "@wydolni/core/patterns-card";
import { toAdaptDay } from "@/components/plan/adapt";
import { observationTextKey, observationTextParams, trendsObservations } from "@wydolni/core/week-observations";
import { isModuleOn } from "@wydolni/core/app-modules";
import { strengthDaysFromLogs } from "@wydolni/core/strength-key-run";
import { createStrengthRepo } from "@wydolni/data/strength";
import { getStore } from "@/lib/data";
import { useModules } from "@/lib/modules";
import { trendsWeekDeltas, weekDeltaParams } from "@wydolni/core/week-deltas";
import { monthDeltaParams, monthDeltas, monthStrength, monthWindows } from "@wydolni/core/month-deltas";
import { monthRecords } from "@wydolni/core/month-records";
import { loggedRunDates, missedSentenceKind, weekMissed } from "@wydolni/core/week-missed";
import { kmDiffKind, weekConsistency, weekSentenceKind } from "@wydolni/core/week-consistency";
import { sleepBalance } from "@wydolni/core/sleep-balance";
import { sleepConsistency } from "@wydolni/core/sleep-consistency";
import { easyRunEffort } from "@wydolni/core/easy-run-effort";
import { getUnit } from "@wydolni/core/catalog";
import { volumeVsUsual } from "@wydolni/core/volume-vs-usual";
import { runnerForm } from "@wydolni/core/runner-form";
import { deltasForModules, observationAllowed, patternsForModules, trendsCardVisible, weekLoadColumns, weekTimeForModules, type TrendsCard } from "@wydolni/core/trends-modules";
import { TRENDS_SECTIONS } from "@wydolni/core/trends-sections";
import { strengthWeekLine, strengthWeeksTable } from "@wydolni/core/strength-weeks";
import { type TrainingKind, weekTimeByKind } from "@wydolni/core/week-time";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { WEEK_LOAD_INTAKE, weekLoadExportRows, weekLoadVsIntake } from "@wydolni/core/week-load-intake";
import { currentHrZones, loadWeeklyEasyShare } from "@wydolni/data/easy-share";
import { strengthDatedSessions, strengthLoadIn } from "@wydolni/data/strength-calendar";
import { TREND_METRICS, TREND_RANGES, type TrendMetric, type TrendRange, buildTrendSeries, comparePeriods, periodComparisonView, tdeeEstimateView, trendInsights } from "@wydolni/core/trends";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { useConsents } from "@/components/legal/useConsents";
import { dayLabel, durationLabel } from "@/components/plan/format";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { repos as planRepos, useLocalData } from "@/components/plan/data";
import { Loading, SectionTitle, Segmented } from "@/components/plan/ui";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { PrintButton } from "@/components/ui/PrintButton";
import { goalRepos, HISTORY_DAYS } from "./model";
import type { Domain } from "@wydolni/ui-tokens";
import { type ChartSeries, TrendChart } from "./TrendChart";
import { WeightTrendCard } from "./WeightTrendCard";
import { IntakeWeightCard } from "./IntakeWeightCard";
import { WeekLoadIntakeCard } from "./WeekLoadIntakeCard";
import { SleepNightsStrip } from "./SleepNightsStrip";
import { RunnerFormCards } from "./RunnerFormCards";
import { TrendsSectionChips, trendsSectionId } from "./TrendsSections";
import { missingText } from "./WeightGoalCard";
import { GoalsFootnote, TryLongerRange, hasValues } from "./ui";

/** Strength sessions of the 8 weeks in the load table; only with the strength module on. A failed read hides the column, not the screen. */
function loadStrength(today: string, on: boolean) {
  if (!on) return Promise.resolve(null);
  const firstMonday = addDays(startOfWeek(today), -7 * (WEEK_LOAD_INTAKE.weeks - 1));
  return strengthDatedSessions(getStore(), firstMonday, addDays(startOfWeek(today), 6)).catch(() => null);
}

/** Strength line of the month card: module sessions and journal activities of this and last month (module on only; a failed read hides the line, not the screen). */
async function loadMonthStrength(today: string, on: boolean) {
  if (!on) return null;
  try {
    const from = monthWindows(today).previous.start;
    const [module, journal] = await Promise.all([strengthLoadIn(getStore(), from, today), createActivitiesRepo(getStore()).list()]);
    return monthStrength({
      today,
      module,
      journal: journal.filter((a) => a.local_date >= from && a.local_date <= today).map((a) => ({ date: a.local_date, durationS: a.duration_s ?? 0, sport: a.sport })),
    });
  } catch {
    return null;
  }
}

const TIME_KEYS = { run: "goals.trends.week.timeRun", strength: "goals.trends.week.timeStrength", other: "goals.trends.week.timeOther" } as const satisfies Record<TrainingKind, MessageKey>;

/** Journal rows for the training-time and strength lines. A failed read hides those lines, not the screen. */
async function loadJournal() {
  try {
    return (await createActivitiesRepo(getStore()).list()).map((a) => ({ date: a.local_date, sport: a.sport, durationS: a.duration_s ?? 0 }));
  } catch {
    return null;
  }
}

/** "19 h 20 min" / "45 min" — whole minutes split once (never "1 h 60 min"). */
const trainingTime = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  return h > 0 ? t("goals.trends.month.timeHm", { hours: h, minutes: minutes % 60 }) : t("goals.trends.month.timeM", { minutes });
};

async function load(today: string, strengthOn: boolean) {
  const r = goalRepos();
  const [trends, goal, runs, planRows, monthRuns, strength, strengthHistory, races, hrZones, monthLift, journal, strengthWeek] = await Promise.all([
    r.trends.load(addDays(today, -HISTORY_DAYS), today, today),
    r.goals.activeOf("weight"),
    planRepos().plan.executed(addDays(today, -(HISTORY_DAYS - 1)), today),
    planRepos().plan.listRange(startOfWeek(today), addDays(startOfWeek(today), 6)),
    planRepos().plan.executedRuns(addDays(today, -400), today),
    loadStrength(today, strengthOn),
    // Zapis serii (lokalnie / konto) — do obserwacji „ciężka siłownia dzień przed akcentem” (#2102).
    createStrengthRepo(getStore()).history(),
    // Race days do not count as a long-run jump (#2186).
    planRepos().races.list(),
    currentHrZones(getStore(), today),
    loadMonthStrength(today, strengthOn),
    loadJournal(),
    // Module sessions of this week for the training-time line.
    strengthOn ? strengthLoadIn(getStore(), startOfWeek(today), today).catch(() => null) : [],
  ]);
  const strengthDays = strengthDaysFromLogs(strengthHistory.map((h) => ({ ...h.log, plannedRir: h.plannedRir }))).filter((d) => d.date >= addDays(today, -14));
  const weekTime = journal && strengthWeek && weekTimeByKind(journal, strengthWeek, startOfWeek(today));
  return { ...trends, runs, planRows, monthRuns, strength, strengthDays, journal, weekTime, monthLift, raceDates: races.map((x) => x.race_date), hrZones, weightTargetKg: goal && goal.direction !== "maintain" ? goal.target_value : null };
}


const unit = (key: "kg" | "kcal" | "steps" | "h" | "bpm" | "ms" | "pts") => t(`goals.trends.unit.${key}`);

/** Trendy (ekran za bramką `health_data` na stronie). Kcal z posiłków tylko ze zgodą `nutrition_data`. */
export function TrendsScreen() {
  // Saved module choice (null = none saved: everything shows). Running-only and eating-only content follows it (#2170).
  const modules = useModules();
  const show = (card: TrendsCard) => trendsCardVisible(card, modules);
  const strengthOn = isModuleOn(modules, "strength");
  const { data, today, error, reload } = useLocalData((day) => load(day, strengthOn), strengthOn ? "strength" : "");
  // Reads heart-rate recordings, so it comes after the screen; a failed read hides the column, not the screen (#2171).
  const columns = weekLoadColumns(modules);
  const { data: easyShare } = useLocalData(async (day) => (columns.running ? loadWeeklyEasyShare(getStore(), day).catch(() => null) : null), columns.running ? "easy" : "");
  const { states } = useConsents();
  const [weeks, setWeeks] = useState<TrendRange>(4);
  if (!data || !today || !states) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="cards" />;

  const days = consentScopedDays(data.days, grantedFrom(states));
  const tdeePicture = energyPicture(days, data.body, today).tdee;
  const formula = tdeePicture.formula;
  const tdeeView = tdeeEstimateView(tdeePicture);
  const s = buildTrendSeries(days, { end: today, weeks, formulaTdee: formula });
  const weightCard = weightTrendCard({ days, today, formulaTdee: formula, targetKg: data.weightTargetKg });
  const runDays = data.runs.map((e) => ({ date: e.date, distanceKm: e.distanceKm, durationS: e.durationS }));
  const form = show("runnerForm") ? runnerForm(data.monthRuns, today, data.hrZones) : null;
  const volume = show("volumeVsUsual") ? volumeVsUsual(runDays.filter((r) => r.date >= addDays(today, -34)), today) : null;
  const consistency = weekConsistency(data.planRows.map(toAdaptDay), { weekOf: today, today, runDates: data.runs.map((r) => r.date), runs: data.runs });
  const records = monthRecords(data.monthRuns, today);
  const effort = show("easyRunEffort")
    ? easyRunEffort(
        data.monthRuns.map((r) => ({ date: r.date, rpe: r.rpe, easy: getUnit((r.unitCode ?? "").toUpperCase())?.category === "E", distanceKm: r.distanceKm, durationS: r.durationS, source: r.source })),
        today,
      )
    : null;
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
  const gymWeek = data.strength && data.journal ? strengthWeekLine(data.strength, data.journal, startOfWeek(today)) : null;
  const missed = show("weekMissed") ? weekMissed(data.planRows.map(toAdaptDay), { today, doneDates: loggedRunDates(data.runs) }) : [];
  const deltas = deltasForModules(trendsWeekDeltas({ days, runs: runDays, today }), modules);
  const months = deltasForModules(monthDeltas({ days, runs: runDays, today }), modules);
  const patterns = patternsForModules(patternsCard(days, runDays), modules);
  const intakeWeight = intakeVsWeight(days, today, tdeePicture.tdee);
  const weekLoad = show("weekLoadIntake") ? weekLoadVsIntake(days, runDays, today) : [];
  const strengthWeeks = data.strength && data.journal && weekLoad[0] ? strengthWeeksTable(data.strength, data.journal, weekLoad[0].weekStart, weekLoad.length) : null;
  const sleep = sleepConsistency(days, today);
  const balance = sleepBalance(days, today);
  const from = s.days[0]!;
  const insights = trendInsights(days.filter((d) => d.day >= from));
  // TDEE tygodniowe na dni tygodnia (tylko wynik z Twoich danych — wzór nie jest „trendem”).
  const tdeeDaily = s.days.map((_, i) => {
    const w = s.tdeeWeekly[Math.floor(i / 7)];
    return w && w.source !== "formula" && w.source !== "none" ? w.tdee : null;
  });

  const summaryLine = (avg: number | null, f: (v: number) => string, change?: string | null) =>
    [avg !== null ? t("goals.trends.average", { value: f(avg) }) : null, change ? t("goals.trends.change", { value: change }) : null]
      .filter(Boolean)
      .join(" · ");

  const kg = (v: number) => `${fmt(v, 1)} ${unit("kg")}`;
  const weight = s.summary.weightKg;
  const weightChange = s.weightAvgChangeKg !== null ? `${fmtSigned(s.weightAvgChangeKg, 1)} ${unit("kg")}` : null;

  const charts: {
    title: string;
    series: ChartSeries[];
    format: (v: number) => string;
    zero?: boolean;
    domain?: readonly [number, number];
    summary: string;
    hue: Domain;
    metric: TrendMetric;
    digits: number;
    unit: string;
  }[] = [
    {
      title: t("goals.trends.weight"),
      series: [
        { label: t("goals.trends.weightAvg"), values: s.weightAvg7, tone: "accent", style: "line" },
        { label: t("goals.trends.weightLegend"), values: s.values.weightKg, tone: "muted", style: "dots" },
      ],
      format: kg,
      hue: "body",
      summary: summaryLine(weight.average, kg, weightChange),
      metric: "weightKg",
      digits: 1,
      unit: unit("kg"),
    },
    {
      title: t("goals.trends.kcal"),
      series: [
        { label: t("goals.trends.kcalLegend"), values: s.values.intakeKcal, tone: "accent", style: "bars" },
        { label: t("goals.trends.tdeeLegend"), values: tdeeDaily, tone: "muted", style: "step" },
      ],
      format: (v) => `${fmt(v, 0)} ${unit("kcal")}`,
      zero: true,
      hue: "food",
      summary: summaryLine(s.summary.intakeKcal.average, (v) => `${fmt(v, 0)} ${unit("kcal")}`),
      metric: "intakeKcal",
      digits: 0,
      unit: unit("kcal"),
    },
    {
      title: t("goals.trends.steps"),
      series: [{ label: t("goals.trends.steps"), values: s.values.steps, tone: "accent", style: "bars" }],
      format: (v) => fmt(v, 0),
      zero: true,
      hue: "move",
      summary: summaryLine(s.summary.steps.average, (v) => `${fmt(v, 0)} ${unit("steps")}`),
      metric: "steps",
      digits: 0,
      unit: unit("steps"),
    },
    {
      title: t("goals.trends.sleep"),
      series: [{ label: t("goals.trends.sleep"), values: s.values.sleepHours, tone: "accent", style: "line" }],
      format: (v) => `${fmt(v, 1)} ${unit("h")}`,
      hue: "rest",
      summary: summaryLine(s.summary.sleepHours.average, (v) => `${fmt(v, 1)} ${unit("h")}`),
      metric: "sleepHours",
      digits: 1,
      unit: unit("h"),
    },
    {
      title: t("goals.trends.rhr"),
      series: [{ label: t("goals.trends.rhr"), values: s.values.rhr, tone: "accent", style: "line" }],
      format: (v) => `${fmt(v, 0)} ${unit("bpm")}`,
      hue: "rest",
      summary: summaryLine(s.summary.rhr.average, (v) => `${fmt(v, 0)} ${unit("bpm")}`),
      metric: "rhr",
      digits: 0,
      unit: unit("bpm"),
    },
    {
      title: t("goals.trends.hrv"),
      series: [{ label: t("goals.trends.hrv"), values: s.values.hrv, tone: "accent", style: "line" }],
      format: (v) => `${fmt(v, 0)} ${unit("ms")}`,
      hue: "rest",
      summary: summaryLine(s.summary.hrv.average, (v) => `${fmt(v, 0)} ${unit("ms")}`),
      metric: "hrv",
      digits: 0,
      unit: unit("ms"),
    },
    {
      title: `${t("goals.trends.mood")} · ${t("goals.trends.energy")}`,
      series: [
        { label: t("goals.trends.mood"), values: s.values.mood, tone: "accent", style: "line" },
        { label: t("goals.trends.energy"), values: s.values.energy, tone: "muted", style: "line" },
      ],
      format: (v) => fmt(v, 1),
      domain: [1, 5],
      hue: "rest",
      summary: summaryLine(s.summary.mood.average, (v) => `${fmt(v, 1)} ${unit("pts")}`),
      metric: "mood",
      digits: 1,
      unit: unit("pts"),
    },
  ];

  // Porównanie ze średnią z poprzedniego okresu o tej samej długości (null = za mało pomiarów w którymś z nich).
  const comparisonLine = (metric: TrendMetric, digits: number, unitText: string) => {
    const view = periodComparisonView(comparePeriods(days, metric, { end: today, weeks }), digits);
    if (!view) return null;
    if (view.kind === "same") return t("goals.trends.vsPreviousSame", { count: weeks });
    return t("goals.trends.vsPrevious", { value: `${fmtSigned(view.delta, digits)} ${unitText}`, count: weeks });
  };

  const longestRange = Math.max(...TREND_RANGES) as TrendRange;
  // Weight, sleep and the rest of the wellness part need at least one entry in the chosen range. A runner who only
  // imported runs still gets the running part.
  const hasMetrics = TREND_METRICS.some((m) => s.summary[m].count > 0);
  if (!hasMetrics && !(columns.running && data.runs.length > 0)) {
    return (
      <>
        <Card>
          <EmptyState
            icon="trends"
            text={t("goals.trends.empty")}
            action={<ButtonLink href="/app" size="sm">{t("goals.trends.emptyAction")}</ButtonLink>}
          />
        </Card>
        <GoalsFootnote />
      </>
    );
  }

  // Sections shown on this screen (#2168): a section without any card gets neither a heading nor a chip.
  const sections = TRENDS_SECTIONS.filter((section) =>
    section === "form"
      ? form !== null
      : section === "load"
        ? Boolean(effort) || weekLoad.length > 0
        : section === "sleep"
          ? Boolean(sleep)
          : section === "week" || hasMetrics,
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label={t("goals.trends.range")}
          value={String(weeks)}
          options={TREND_RANGES.map((w) => ({ value: String(w), label: t("goals.trends.weeks", { count: w }) }))}
          onChange={(v) => setWeeks(Number(v) as TrendRange)}
        />
        <div className="flex flex-wrap gap-2">
          <PrintButton label={t("goals.trends.print.action")} />
          <ButtonLink href="/app/cele" variant="secondary">
            {t("goals.openGoals")}
          </ButtonLink>
        </div>
      </div>

      {/* Print (#2197): `trends-print` turns Ctrl+P and the button into an A4 page with only the cards marked
          `trends-print-keep` — see globals.css. The screen does not change. */}
      <div className="trends-print trends-print-keep hidden print:block">
        <h2 className="text-xl font-semibold">{t("goals.trends.print.title", { date: formatDayLabel(today, "dateLong") })}</h2>
      </div>

      <TrendsSectionChips sections={sections} />

      <SectionTitle id={trendsSectionId("week")} size="lg" focusable>
        {t("goals.trends.sections.week")}
      </SectionTitle>
      <Card className="trends-print-keep flex flex-col gap-2" data-testid="week-observations">
        <SectionTitle>{t("goals.trends.week.title")}</SectionTitle>
        {weekObs.length > 0 ? (
          <ul className="flex list-disc flex-col gap-1 pl-5 text-md text-ink">
            {weekObs.map((o) => (
              <li key={o.rule}>{t(`nutrition.weekSummary.obs.${observationTextKey(o)}` as MessageKey, observationTextParams(o.params))}</li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="trends" text={t("goals.trends.week.none")} />
        )}
        {weekTime ? (
          <p className="text-md text-ink" data-testid="week-time">
            {t("goals.trends.week.time", { parts: weekTime.map((k) => t(TIME_KEYS[k.kind], { time: durationLabel(k.minutes * 60) })).join(", ") })}
          </p>
        ) : null}
        {gymWeek ? (
          <p className="text-md text-ink" data-testid="week-strength">
            {t("goals.trends.week.strength", { done: gymWeek.done, planned: gymWeek.planned })}
            {gymWeek.sets > 0 ? t("goals.trends.week.strengthSets", { sets: gymWeek.sets }) : null}
          </p>
        ) : null}
        <p className="text-sm text-muted">{t("goals.trends.week.note")}</p>
      </Card>

      {deltas.length > 0 ? (
        <Card className="trends-print-keep flex flex-col gap-2" data-testid="week-deltas">
          <SectionTitle>{t("goals.trends.deltas.title")}</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {deltas.map((d) => (
              <li key={d.key}>
                <Badge tone="neutral" className="whitespace-normal font-medium">
                  {t(`goals.trends.deltas.${d.key}`, weekDeltaParams(d, fmt))}
                </Badge>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">{t("goals.trends.deltas.note")}</p>
        </Card>
      ) : null}

      {show("weekConsistency") ? (
        <Card className="flex flex-col gap-2" data-testid="week-consistency">
          <SectionTitle>{t("goals.trends.consistency.title")}</SectionTitle>
          {consistency ? (
            <>
              <p className="text-md text-ink">
                {t(`goals.trends.consistency.${weekSentenceKind(consistency)}`, { planned: consistency.planned, done: consistency.finished })}
              </p>
              <ul className="flex flex-wrap gap-2" aria-label={t("goals.trends.consistency.listLabel")}>
                {consistency.sessions.map((s) => (
                  <li key={s.id} className="rounded-md border border-line px-2 py-1 text-sm text-ink">
                    <span className="capitalize">{weekdayShort(s.date)}</span> · {t(`goals.trends.consistency.${s.state}`)}
                  </li>
                ))}
              </ul>
              {consistency.kmVsPlan ? (
                <p className="text-sm text-ink">
                  {t(`goals.trends.consistency.km.${kmDiffKind(consistency.kmVsPlan)}`, { logged: fmt(consistency.kmVsPlan.loggedKm, 1), planned: fmt(consistency.kmVsPlan.plannedKm, 1), diff: fmt(Math.abs(consistency.kmVsPlan.diffKm), 1) })}
                </p>
              ) : null}
              {consistency.extraRuns > 0 ? <p className="text-sm text-muted">{t("goals.trends.consistency.extra", { count: consistency.extraRuns })}</p> : null}
              <p className="text-sm text-muted">{t("goals.trends.consistency.note")}</p>
            </>
          ) : (
            <EmptyState icon="trends" text={t("goals.trends.consistency.empty")} />
          )}
        </Card>
      ) : null}

      {missed.length > 0 ? (
        <Card className="flex flex-col gap-2" data-testid="week-missed">
          <SectionTitle>{t("goals.trends.missed.title")}</SectionTitle>
          <p className="max-w-prose text-md text-muted">{t("goals.trends.missed.lead")}</p>
          <ul className="flex flex-col gap-2" aria-label={t("goals.trends.missed.listLabel")}>
            {missed.map((m) => {
              const params = { day: dayLabel(m.date), km: fmt(m.distanceKm, 1), minutes: Math.round(m.durationS / 60), to: m.toDate ? dayLabel(m.toDate) : "" };
              const text = t(`goals.trends.missed.${missedSentenceKind(m)}`, params);
              return (
                <li key={m.id} className="rounded-control border border-line px-3 py-2 text-md text-ink">
                  {text}
                </li>
              );
            })}
          </ul>
          <div>
            <ButtonLink href="/app/plan" variant="secondary" size="sm">
              {t("goals.trends.missed.open")}
            </ButtonLink>
          </div>
        </Card>
      ) : null}

      {volume ? (
        <Card className="flex flex-col gap-1" data-testid="volume-vs-usual">
          <SectionTitle>{t("goals.trends.volume.title")}</SectionTitle>
          <p className="text-md text-ink">
            {t(`goals.trends.volume.${volume.label}`, { pct: volume.pct, km: fmt(volume.km, 1), usual: fmt(volume.usualKm, 1) })}
          </p>
          <p className="text-sm text-muted">{t("goals.trends.volume.basis", { usual: fmt(volume.usualKm, 1), count: volume.windows })}</p>
        </Card>
      ) : null}

      {months.length > 0 || data.monthLift ? (
        <Card className="flex flex-col gap-2" data-testid="month-deltas">
          <SectionTitle>{t("goals.trends.month.title")}</SectionTitle>
          {months.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {months.map((d) => (
                <li key={d.key}>
                  <Badge tone="neutral" className="whitespace-normal font-medium">
                    {t(`goals.trends.month.${d.key}`, monthDeltaParams(d, fmt))}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
          {data.monthLift ? (
            <p className="text-md text-ink" data-testid="month-strength">
              {t("goals.trends.month.strength", {
                sessions: data.monthLift.sessions,
                prev: data.monthLift.prevSessions,
                time: trainingTime(data.monthLift.trainingMinutes),
              })}
            </p>
          ) : null}
          <p className="text-sm text-muted">{t("goals.trends.month.note")}</p>
        </Card>
      ) : null}

      {show("monthRecords") ? (
        <Card className="flex flex-col gap-2" data-testid="month-records">
          <SectionTitle>{t("goals.trends.records.title")}</SectionTitle>
          {records ? (
            <>
              <ul className="flex flex-col gap-1 text-md text-ink" aria-label={t("goals.trends.records.listLabel")}>
                <li>{t("goals.trends.records.days", { current: records.current.trainingDays, previous: records.previous.trainingDays })}</li>
                <li>{t("goals.trends.records.km", { current: fmt(records.current.distanceKm, 1), previous: fmt(records.previous.distanceKm, 1) })}</li>
                <li>
                  {t("goals.trends.records.longest", { km: fmt(records.current.longestKm, 1), date: records.current.longestDate ? dayLabel(records.current.longestDate) : "" })}
                  {records.longestIsPersonalBest ? ` ${t("goals.trends.records.best")}` : ""}
                </li>
              </ul>
              <p className="text-sm text-muted">{t("goals.trends.records.note")}</p>
            </>
          ) : (
            <EmptyState icon="star" text={t("goals.trends.records.empty")} />
          )}
        </Card>
      ) : null}

      {form ? (
        <>
          <SectionTitle id={trendsSectionId("form")} size="lg" focusable>
            {t("goals.trends.sections.form")}
          </SectionTitle>
          <RunnerFormCards form={form} />
        </>
      ) : null}

      {sections.includes("load") ? (
        <SectionTitle id={trendsSectionId("load")} size="lg" focusable>
          {t("goals.trends.sections.load")}
        </SectionTitle>
      ) : null}
      {effort ? (
        <Card className="flex flex-col gap-1" data-testid="easy-run-effort">
          <SectionTitle>{t("goals.trends.easyEffort.title")}</SectionTitle>
          <p className="text-md text-ink">{t(`goals.trends.easyEffort.${effort.kind}`, { recent: fmt(effort.recentAvg, 1), baseline: fmt(effort.baselineAvg, 1) })}</p>
          <p className="text-sm text-muted">{t("goals.trends.easyEffort.basis", { recentRuns: effort.recentRuns, baselineRuns: effort.baselineRuns })}</p>
        </Card>
      ) : null}

      <WeekLoadIntakeCard rows={weekLoad} exportRows={weekLoadExportRows(weekLoad, days, data.monthRuns, today)} strength={strengthWeeks} easyShare={easyShare} columns={columns} />

      {hasMetrics ? (
        <>
          <SectionTitle id={trendsSectionId("weight")} size="lg" focusable>
            {t("goals.trends.sections.weight")}
          </SectionTitle>
          <WeightTrendCard model={weightCard} today={today} />
          {intakeWeight.show && show("intakeWeight") ? <IntakeWeightCard line={intakeWeight} /> : null}
          {show("energyExpenditure") ? (
            <Card className="flex flex-col gap-2">
              <SectionTitle>{t("goals.trends.tdeeCard.title")}</SectionTitle>
              {tdeeView.state === "estimate" ? (
                <>
                  <p className="font-numeric text-xl text-ink">{t("goals.trends.tdeeCard.value", { value: fmt(tdeeView.value as number, 0) })}</p>
                  <p className="font-numeric text-sm text-muted">
                    {t(`goals.weight.source.${tdeeView.source}` as MessageKey)}
                    {tdeeView.low !== null && tdeeView.high !== null
                      ? ` · ${t("goals.weight.tdeeRange", { low: fmt(tdeeView.low, 0), high: fmt(tdeeView.high, 0) })}`
                      : ""}
                  </p>
                </>
              ) : (
                <p className="text-md text-muted">{t("goals.trends.tdeeCard.notEnough")}</p>
              )}
              {tdeeView.source === "formula" || tdeeView.source === "none" ? (
                <p className="text-sm text-muted">{missingText(tdeePicture)}</p>
              ) : null}
              <p className="text-sm text-muted">{t("goals.trends.tdeeCard.note")}</p>
            </Card>
          ) : null}
        </>
      ) : null}

      {sleep ? (
        <SectionTitle id={trendsSectionId("sleep")} size="lg" focusable>
          {t("goals.trends.sections.sleep")}
        </SectionTitle>
      ) : null}
      {sleep ? (
        <Card className="trends-print-keep flex flex-col gap-1" data-testid="sleep-consistency">
          <SectionTitle>{t("goals.trends.sleepConsistency.title")}</SectionTitle>
          <p className="text-md text-ink">
            {t("goals.trends.sleepConsistency.line", { avg: fmt(sleep.averageHours, 1), nights: sleep.nights, spread: sleep.spreadMinutes })}
          </p>
          {sleep.shorterNights && sleep.usualHours !== null ? (
            <p className="text-md text-ink">{t("goals.trends.sleepConsistency.shorter", { count: sleep.shorterNights, usual: fmt(sleep.usualHours, 1) })}</p>
          ) : null}
          {balance ? (
            <p className="text-md text-ink" data-testid="sleep-balance">
              {t("goals.trends.sleepConsistency.balance", { diff: fmtSigned(balance.balanceHours, 1), usual: fmt(balance.targetHours, 1) })}
            </p>
          ) : null}
          {balance ? <SleepNightsStrip balance={balance} /> : null}
          <p className="text-sm text-muted">{t("goals.trends.sleepConsistency.note")}</p>
        </Card>
      ) : null}

      {hasMetrics ? (
        <>
          <SectionTitle id={trendsSectionId("patterns")} size="lg" focusable>
            {t("goals.trends.sections.patterns")}
          </SectionTitle>
          <Card className="flex flex-col gap-3">
            <SectionTitle>{t("goals.trends.insights")}</SectionTitle>
            {insights.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {insights.map((i) => (
                  <li key={i.code} className="flex gap-2 text-md text-ink">
                    <Icon name="info" size={20} className="mt-0.5 shrink-0 text-muted" />
                    <span>{i.message}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-md text-muted">{t("goals.trends.insightsNone")}</p>
            )}
            <p className="text-sm text-muted">{t("goals.trends.insightsNote")}</p>
          </Card>

          <Card className="flex flex-col gap-2" data-testid="patterns-card">
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2">
                <SectionTitle>{t("goals.trends.patterns.title")}</SectionTitle>
                <span className="text-sm text-muted">{t("goals.trends.patterns.summary")}</span>
              </summary>
              <div className="mt-2 flex flex-col gap-3">
                {patterns.map((p) => (
                  <div key={p.kind} className="flex flex-col gap-1">
                    <p className="text-md font-medium text-ink">{t(`goals.trends.patterns.${p.kind}.title`)}</p>
                    <p className="text-md text-ink">
                      {p.state === "insufficient"
                        ? t("goals.trends.patterns.notEnough", { n: p.n, min: p.minPairs })
                        : p.state === "none" || p.strength === null || p.direction === "none"
                          ? t("goals.trends.patterns.none", { n: p.n })
                          : t(`goals.trends.patterns.${p.kind}.${p.direction}${p.strength === "strong" ? "Strong" : "Moderate"}`)}
                    </p>
                    {p.state === "shown" && p.shortSpan ? <p className="text-sm text-muted">{t("goals.trends.patterns.short")}</p> : null}
                  </div>
                ))}
                <p className="text-sm text-muted">{t("goals.trends.patterns.note")}</p>
              </div>
            </details>
          </Card>

          <SectionTitle id={trendsSectionId("charts")} size="lg" focusable>
            {t("goals.trends.sections.charts")}
          </SectionTitle>
          <div className="grid gap-4 wide:grid-cols-2">
            {charts.filter((c) => c.metric !== "intakeKcal" || show("kcalChart")).map((c) => (
              <Card key={c.title} className="flex flex-col gap-2">
                <TrendChart title={c.title} days={s.days} series={c.series} format={c.format} zeroBased={c.zero} domain={c.domain} hue={c.hue} />
                {longestRange > weeks && !hasValues(c.series) ? <TryLongerRange weeks={longestRange} onPick={() => setWeeks(longestRange)} /> : null}
                {c.summary ? <p className="font-numeric text-sm text-muted">{c.summary}</p> : null}
                {(() => {
                  const line = comparisonLine(c.metric, c.digits, c.unit);
                  return line ? <p className="font-numeric text-sm text-muted">{line}</p> : null;
                })()}
              </Card>
            ))}
          </div>
        </>
      ) : (
        <Card>
          <EmptyState icon="trends" text={t("goals.trends.emptyWellness")} action={<ButtonLink href="/app" size="sm">{t("goals.trends.emptyAction")}</ButtonLink>} />
        </Card>
      )}
      <GoalsFootnote />
    </>
  );
}
