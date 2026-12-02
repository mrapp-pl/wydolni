import { formatDistance, paceBandScenarios, parseClock, raceDistanceKm } from "@wydolni/core/calculators";
import { intervalTimes } from "@wydolni/core/pace-table";
import { metronomeTable } from "@wydolni/core/metronome";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { buildRunWalkSession } from "@wydolni/core/run-walk";
import { startCard } from "@wydolni/core/start-card";
import { START_CARD_DISTANCE_KM } from "@wydolni/core/start-card-url";
import { DEFAULT_FUEL_PRODUCTS } from "@wydolni/core/fueling";
import { intervalTemplateById, intervalTimeline } from "@wydolni/core/interval-timeline";
import { groupPaces, staggerStarts } from "@wydolni/core/group-session";
import { DEFAULT_GROUP_STATE, toGroupInputs } from "@wydolni/core/group-session-url";
import { t } from "@wydolni/ui-tokens/i18n";
import { IntervalTimesTable } from "./IntervalTimesTable";
import { PaceBandTable } from "./PaceBandTable";
import { RunWalkTable } from "./RunWalkTable";
import { ResultTable } from "./results";
import { TOOL_SPACE } from "./ToolSpace";

/**
 * Stan domyślny narzędzi wyrenderowany na serwerze (fallback `<Suspense>`): tabela jest w HTML bez JavaScriptu,
 * a po załadowaniu klient podmienia ją na narzędzie z parametrami z adresu.
 */
export const PACE_BAND_FALLBACK = { distance: "10k", goal: "50:00" } as const;
export const INTERVAL_TIMES_FALLBACK_PACE = "4:30";

export function PaceBandFallback() {
  const goalSeconds = parseClock(PACE_BAND_FALLBACK.goal) ?? 0;
  const scenarios = paceBandScenarios({ distanceKm: raceDistanceKm(PACE_BAND_FALLBACK.distance), goalSeconds });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-md text-muted print:hidden">
        {t("calc.paceBand.exampleNote", { distance: t(`calc.distances.${PACE_BAND_FALLBACK.distance}`), goal: PACE_BAND_FALLBACK.goal })}
      </p>
      <PaceBandTable scenarios={scenarios} />
    </div>
  );
}

export function IntervalTimesFallback() {
  const paceS = parseClock(INTERVAL_TIMES_FALLBACK_PACE) ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-md text-muted print:hidden">{t("calc.intervalTimes.exampleNote", { pace: formatPace(paceS) })}</p>
      <IntervalTimesTable rows={intervalTimes(paceS)} />
    </div>
  );
}

export const RUN_WALK_FALLBACK = { level: "pierwszy-raz", minutes: 30 } as const;

export function RunWalkDayFallback() {
  const session = buildRunWalkSession(RUN_WALK_FALLBACK);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-md text-muted print:hidden">
        {t("calc.runWalkDay.exampleNote", { level: t(`calc.runWalkDay.levels.${RUN_WALK_FALLBACK.level}`), minutes: RUN_WALK_FALLBACK.minutes })}
      </p>
      <RunWalkTable session={session} />
    </div>
  );
}

export const START_CARD_FALLBACK = { distance: "10k", goal: "50:00" } as const;

export function StartCardFallback() {
  const targetS = parseClock(START_CARD_FALLBACK.goal) ?? 0;
  const card = startCard({ distanceKm: START_CARD_DISTANCE_KM[START_CARD_FALLBACK.distance], targetS, products: DEFAULT_FUEL_PRODUCTS });
  if (!card) return null;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-md text-muted print:hidden">
        {t("calc.startCard.exampleNote", { distance: t(`calc.distances.${START_CARD_FALLBACK.distance}`), goal: START_CARD_FALLBACK.goal })}
      </p>
      <p className="text-md text-ink">{t("calc.startCard.summary", { pace: formatPace(card.paceSecPerKm), limit: formatPace(card.firstKmLimit) })}</p>
      <ResultTable
        label={t("calc.startCard.tableLabel")}
        columns={[
          { label: t("calc.startCard.colKm") },
          { label: t("calc.startCard.colTime"), numeric: true },
          { label: t("calc.startCard.colPace"), numeric: true },
        ]}
        rows={card.rows.map((r) => [
          r.isFinish ? t("calc.startCard.finish") : `${formatDistance(r.km, 2)} ${t("calc.common.km")}`,
          formatDuration(r.cumulativeS),
          formatPace(r.paceSecPerKm),
        ])}
      />
    </div>
  );
}

export function GroupSessionFallback() {
  const { workout, groups } = DEFAULT_GROUP_STATE;
  const plans = groupPaces(workout, toGroupInputs(groups));
  if (!plans) return null;
  const delays = staggerStarts(plans);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-md text-muted print:hidden">
        {t("calc.groupSession.exampleNote", { workout: `${workout.reps} × ${workout.distanceM} m · ${t(`calc.zones.${workout.zone}.name`)}` })}
      </p>
      <ResultTable
        label={t("calc.groupSession.tableLabel")}
        columns={[
          { label: t("calc.groupSession.colGroup") },
          { label: t("calc.groupSession.colPace"), numeric: true },
          { label: t("calc.groupSession.colRep"), numeric: true },
          { label: t("calc.groupSession.colStart"), numeric: true },
        ]}
        rows={plans.map((p, i) => [
          p.label,
          `${formatPace(p.range.fast)}–${formatPace(p.range.slow)}`,
          formatDuration(p.repSeconds),
          delays[i] === 0 ? t("calc.groupSession.startNow") : `+${formatDuration(delays[i] ?? 0)}`,
        ])}
      />
    </div>
  );
}

/** Stoper interwałów: domyślny szablon jako tabela etapów (rozgrzewka, odcinki, przerwy, schłodzenie) bez JavaScriptu. */
export function IntervalTimerFallback() {
  const template = intervalTemplateById(null);
  const { workout } = template;
  const total = intervalTimeline(workout).totalS;
  const recoveryPhase = (kind: "jog" | "rest") => t(`calc.intervalTimer.phase.${kind}`);
  const rows: string[][] = [[t("calc.intervalTimer.phase.warmup"), "1", formatDuration(workout.warmupS)]];
  for (const b of workout.blocks) {
    rows.push([t("calc.intervalTimer.phase.work"), String(b.reps), formatDuration(b.workS)]);
    rows.push([recoveryPhase(b.recovery), String(b.reps), formatDuration(b.recoverS)]);
  }
  rows.push([t("calc.intervalTimer.phase.cooldown"), "1", formatDuration(workout.cooldownS)]);
  return (
    <div className={`flex flex-col gap-4 ${TOOL_SPACE.intervalTimer}`}>
      <p className="text-md text-muted">
        {t("calc.intervalTimer.exampleNote", { template: t(`calc.intervalTimer.templates.${template.id}`) })}
      </p>
      <ResultTable
        label={t("calc.intervalTimer.tableLabel")}
        columns={[
          { label: t("calc.intervalTimer.colPhase") },
          { label: t("calc.intervalTimer.colReps"), numeric: true },
          { label: t("calc.intervalTimer.colTime"), numeric: true },
        ]}
        rows={rows}
      />
      <p className="text-md text-ink">
        {t("calc.intervalTimer.summary", {
          total: formatDuration(total),
          reps: String(workout.blocks.reduce((n, b) => n + b.reps, 0)),
          warmup: formatDuration(workout.warmupS),
          cooldown: formatDuration(workout.cooldownS),
        })}
      </p>
    </div>
  );
}

/** Metronome: interval table for 150–200 steps per minute without JavaScript. */
export function MetronomeFallback() {
  return (
    <div className={`flex flex-col gap-4 ${TOOL_SPACE.metronome}`}>
      <p className="text-md text-muted print:hidden">{t("calc.metronome.exampleNote")}</p>
      <ResultTable
        label={t("calc.metronome.tableLabel")}
        columns={[{ label: t("calc.metronome.colBpm"), numeric: true }, { label: t("calc.metronome.colInterval"), numeric: true }]}
        rows={metronomeTable().map((r) => [String(r.bpm), String(Math.round(r.intervalMs))])}
      />
    </div>
  );
}
