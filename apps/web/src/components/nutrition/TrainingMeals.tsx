"use client";

import { formatClockMinutes } from "@wydolni/core/daylight";
import type { RecoveryWindow } from "@wydolni/core/recovery-meal";
import type { DaySession, TrainingMeals } from "@wydolni/data/training-meals";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Icon, type IconName } from "@/components/ui/Icon";

/** Sports without their own drawing get the neutral clock. */
const SPORT_ICON: Record<DaySession["sport"], IconName> = {
  run: "run",
  trail_run: "run",
  treadmill: "run",
  walk: "steps",
  hike: "steps",
  ride: "bike",
  strength: "strength",
  swim: "clock",
  other: "clock",
};

const sportName = (s: DaySession) => t(`journal.sport.${s.sport}` as MessageKey);

/** One muted line on the nutrition day: carbs eaten 1–4 h before the long or hard session. A fact, no verdict. */
export function PreSessionLine({ data }: { data: NonNullable<TrainingMeals["preSession"]> }) {
  const text = t(`nutrition.preSession.${data.status}`, { sport: sportName(data.session).toLowerCase(), time: formatClockMinutes(data.session.startMin), carbs: data.carbsG ?? 0 });
  const incomplete = data.incomplete > 0 && data.status !== "noTimes" ? ` ${tp("nutrition.preSession.incomplete", data.incomplete)}` : "";
  return (
    <p className="text-sm text-muted">
      {text}
      {incomplete}
    </p>
  );
}

/** A long or hard session on the meal timeline: when it was and until when meals count as "after training". */
export function TimelineSession({ window: w, timed }: { window: RecoveryWindow<DaySession>; timed: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-control bg-zebra p-3">
      <Icon name={SPORT_ICON[w.session.sport]} size={20} className="mt-0.5 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-col">
        <h3 className="text-md font-semibold text-ink">
          {t("nutrition.meals.timeline.session", { sport: sportName(w.session), from: formatClockMinutes(w.startMin), to: formatClockMinutes(w.sessionEndMin) })}
        </h3>
        {!timed ? (
          <p className="text-sm text-muted">{t("nutrition.meals.timeline.sessionNoTimes")}</p>
        ) : w.shownEndMin !== null ? (
          <p className="text-sm text-muted">{t("nutrition.meals.timeline.sessionWindow", { until: w.shownEndMin === 1440 ? "24:00" : formatClockMinutes(w.shownEndMin) })}</p>
        ) : null}
      </div>
    </div>
  );
}
