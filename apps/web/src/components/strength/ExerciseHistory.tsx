"use client";

import { formatKg } from "@wydolni/core/strength-notation";
import type { ExerciseHistoryEntry, StrengthPrescription } from "@wydolni/core/strength";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { todayLocal } from "@wydolni/core/calendar";
import { exerciseHistory, formatKgChange, historyBars, oneRepMaxTrend, suggestNextLoad, weeklyDoneSets, type ExerciseHistoryPoint, type HistoryTarget, type LoadSuggestion, type OneRepMaxTrend } from "@wydolni/core/strength-history";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";

const dayMonth = (iso: string): string => {
  const [, m, d] = warsawLocalDate(iso).split("-");
  return `${d}.${m}`;
};

const SUGGESTION_KEY: Record<Exclude<LoadSuggestion["reason"], "no_history">, MessageKey> = {
  as_planned: "strength.athlete.suggestionHold",
  easier_than_planned: "strength.athlete.suggestionUp",
  reps_missed: "strength.athlete.suggestionMissed",
  harder_than_planned: "strength.athlete.suggestionHard",
};

/**
 * "Historia" toggle on an exercise card: last sessions' heaviest set as bars (with the same values as a list for
 * screen readers) and the suggested next load. Every number comes from `@wydolni/core`; the suggestion is only
 * applied when the athlete taps it, and only to the sets of this session.
 */
export function ExerciseHistory({
  rx,
  history,
  usedKg,
  onUse,
}: {
  rx: StrengthPrescription;
  history: ExerciseHistoryEntry[];
  /** Load the athlete chose for this session's sets (null = the plan's own). */
  usedKg: number | null;
  onUse: (kg: number | null) => void;
}) {
  const points = exerciseHistory(history.filter((h) => h.log.prescriptionId !== rx.id), { exercise: rx.exercise, catalogKey: rx.catalogKey });
  const suggestion = suggestNextLoad(rx, points);
  const suggestedKg = suggestion.loadKg;

  return (
    <Disclosure summary={t("strength.athlete.history")}>
      <div className="flex flex-col gap-3">
        <ExerciseHistoryView points={points} history={history} target={{ exercise: rx.exercise, catalogKey: rx.catalogKey }} />
        {suggestedKg !== null && suggestion.reason !== "no_history" ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-md text-ink tabular-nums">{t(SUGGESTION_KEY[suggestion.reason], { kg: formatKg(suggestedKg) })}</p>
            {usedKg === suggestedKg ? (
              <Button variant="ghost" onClick={() => onUse(null)}>{t("strength.athlete.suggestionUndo")}</Button>
            ) : (
              <Button variant="secondary" onClick={() => onUse(suggestedKg)}>{t("strength.athlete.suggestionUse", { kg: formatKg(suggestedKg) })}</Button>
            )}
          </div>
        ) : null}
        {usedKg !== null && usedKg !== suggestedKg ? (
          <p className="text-sm text-muted">{t("strength.athlete.suggestionUsed", { kg: formatKg(usedKg) })}</p>
        ) : null}
      </div>
    </Disclosure>
  );
}

/** What was done so far in one exercise: bars of the heaviest sets, done sets per week, estimated max. No plan needed. */
export function ExerciseHistoryView({
  points,
  history,
  target,
}: {
  points: readonly ExerciseHistoryPoint[];
  history: readonly ExerciseHistoryEntry[];
  target: HistoryTarget;
}) {
  const bars = historyBars(points, 6);
  const e1rm = oneRepMaxTrend(points);
  const weekly = weeklyDoneSets(history, target, todayLocal(), 6);
  const weeklyValues = weekly.join(" · ");
  return (
    <>
      {bars.length === 0 ? (
        <p className="text-md text-muted">{t(points.length === 0 ? "strength.athlete.historyEmpty" : "strength.athlete.historyNoLoad")}</p>
      ) : (
        <>
          {bars.length === 1 ? <p className="text-md text-muted">{t("strength.athlete.historyOne")}</p> : null}
          <div role="img" aria-label={t("strength.athlete.historyChartLabel")} className="flex h-24 items-end gap-2">
            {bars.map((b) => (
              <div key={b.loggedAt} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className="text-sm text-muted tabular-nums">{formatKg(b.topLoadKg)}</span>
                {/* The bar's own area, so the labels do not squeeze every bar to the same height. */}
                <span className="flex min-h-0 w-full flex-1 items-end justify-center">
                  <span className="w-full max-w-12 rounded-t-control bg-accent" style={{ height: `${b.heightPct}%` }} />
                </span>
                <span className="text-sm text-muted tabular-nums">{dayMonth(b.loggedAt)}</span>
              </div>
            ))}
          </div>
          <ul className="sr-only" aria-label={t("strength.athlete.historyList")}>
            {bars.map((b) => (
              <li key={b.loggedAt}>
                {t("strength.athlete.historyItem", {
                  date: dayMonth(b.loggedAt),
                  value: b.repsAtTop !== null ? t("strength.athlete.lastTimeLoadReps", { kg: formatKg(b.topLoadKg), reps: b.repsAtTop }) : formatKg(b.topLoadKg),
                })}
              </li>
            ))}
          </ul>
        </>
      )}
      {weekly.some((n) => n > 0) ? (
        <p className="text-md text-ink tabular-nums" aria-label={t("strength.athlete.weeklySetsLabel", { values: weekly.join(", ") })}>
          {t("strength.athlete.weeklySets", { values: weeklyValues })}
        </p>
      ) : null}
      {e1rm ? (
        <div className="flex flex-col gap-1">
          <p className="text-md text-ink tabular-nums">{oneRepMaxText(e1rm)}</p>
          <p className="text-sm text-muted">{t("strength.athlete.e1rmHelp")}</p>
        </div>
      ) : null}
    </>
  );
}

/** "Szacowany ciężar maksymalny: 99 kg (+5,5 kg w 6 tyg.)" — every number from core. */
function oneRepMaxText(e1rm: OneRepMaxTrend): string {
  return e1rm.changeKg !== null && e1rm.weeks !== null
    ? t("strength.athlete.e1rmTrend", { kg: formatKg(e1rm.latestKg), change: formatKgChange(e1rm.changeKg), weeks: e1rm.weeks })
    : t("strength.athlete.e1rm", { kg: formatKg(e1rm.latestKg) });
}
