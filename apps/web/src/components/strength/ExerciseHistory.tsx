"use client";

import {
  formatKg,
  type ExerciseHistoryEntry,
  type StrengthPrescription,
} from "@wydolni/core";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { todayLocal } from "@wydolni/core/calendar";
import { exerciseHistory, formatKgChange, historyBars, oneRepMaxTrend, suggestNextLoad, weeklyDoneSets, type LoadSuggestion, type OneRepMaxTrend, type WeeklySets } from "@wydolni/core/strength-history";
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
  const bars = historyBars(points, 6);
  const suggestion = suggestNextLoad(rx, points);
  const suggestedKg = suggestion.loadKg;
  const e1rm = oneRepMaxTrend(points);
  // This session's own ticked sets count too: the row is about the whole week.
  const weekly = weeklyDoneSets(history, { exercise: rx.exercise, catalogKey: rx.catalogKey }, todayLocal());
  const anyWeekly = weekly.some((w) => w.sets > 0);

  return (
    <Disclosure summary={t("strength.athlete.history")}>
      <div className="flex flex-col gap-3">
        {bars.length === 0 ? (
          <p className="text-md text-muted">{t("strength.athlete.historyEmpty")}</p>
        ) : (
          <>
            {bars.length === 1 ? <p className="text-md text-muted">{t("strength.athlete.historyOne")}</p> : null}
            <div role="img" aria-label={t("strength.athlete.historyChartLabel")} className="flex h-24 items-end gap-2">
              {bars.map((b) => (
                <div key={b.loggedAt} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-sm text-muted tabular-nums">{formatKg(b.topLoadKg)}</span>
                  <span className="w-full max-w-12 rounded-t-control bg-accent" style={{ height: `${b.heightPct * 0.6}%` }} />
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
        {anyWeekly ? (
          <div className="flex flex-col gap-1">
            <p className="text-md text-ink tabular-nums">
              <span aria-hidden="true">{t("strength.athlete.weeklySets", { values: weekly.map((w) => w.sets).join(" · ") })}</span>
              <span className="sr-only">{weeklySetsLabel(weekly)}</span>
            </p>
            <p className="text-sm text-muted">{t("strength.athlete.weeklySetsHelp")}</p>
          </div>
        ) : null}
        {e1rm ? (
          <div className="flex flex-col gap-1">
            <p className="text-md text-ink tabular-nums">{oneRepMaxText(e1rm)}</p>
            <p className="text-sm text-muted">{t("strength.athlete.e1rmHelp")}</p>
          </div>
        ) : null}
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

/** "Szacowany ciężar maksymalny: 99 kg (+5,5 kg w 6 tyg.)" — every number from core. */
function oneRepMaxText(e1rm: OneRepMaxTrend): string {
  return e1rm.changeKg !== null && e1rm.weeks !== null
    ? t("strength.athlete.e1rmTrend", { kg: formatKg(e1rm.latestKg), change: formatKgChange(e1rm.changeKg), weeks: e1rm.weeks })
    : t("strength.athlete.e1rm", { kg: formatKg(e1rm.latestKg) });
}

/** Screen-reader text of the weekly sets row: every week named by its Monday ("tydzień od 07.12: 8"). */
export function weeklySetsLabel(weekly: readonly WeeklySets[]): string {
  const date = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;
  return t("strength.athlete.weeklySetsLabel", {
    weeks: weekly.map((w) => t("strength.athlete.weeklySetsWeek", { date: date(w.weekStart), sets: w.sets })).join(", "),
  });
}
