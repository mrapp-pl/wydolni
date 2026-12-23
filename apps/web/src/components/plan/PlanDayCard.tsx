"use client";

import Link from "next/link";
import { useState } from "react";
import { getUnit } from "@wydolni/core/catalog";
import type { MoveOption } from "@wydolni/core/week-missed";
import { dayHrLimit, formatKm } from "@wydolni/core/plan-week";
import { sameWorkout } from "@wydolni/core/workout-form";
import { RowChangedError } from "@wydolni/data/collection";
import { catalogCodeFromId, editedWorkoutFields, isFromCoach, planDayHeadline, planDayLine, planDayOwnText, workoutFormOfRow, type PlanDayRow, type PlanDayStatus } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useSave } from "@/components/ui/useSave";
import type { Athlete } from "./data";
import { repos } from "./data";
import { DayForm, workoutAthlete } from "./DayForm";
import { dayLabel, durationLabel, dayPaceText } from "./format";
import { Badge } from "./ui";
import { WorkoutExport } from "./WorkoutExport";
import { CoachNote } from "./CoachNote";
import { DayOwnText } from "./DayOwnText";

export const STATUSES: readonly PlanDayStatus[] = ["planned", "done", "changed", "skipped"];

export const statusTone = (s: PlanDayStatus) => (s === "done" ? "ok" : s === "changed" ? "accent" : s === "skipped" ? "warn" : "neutral");

export const isRaceDay = (row: PlanDayRow) => row.race_id !== null && row.catalog_unit_id === null;

/**
 * Status dnia w obszarze aria-live: po „Zrobione” przycisk znika, a zmiana statusu musi być ogłoszona czytnikowi ekranu
 * (WCAG 4.1.3). Wrapper istnieje od początku, zmienia się tylko jego tekst.
 */
export function DayStatusBadge({ status }: { status: PlanDayStatus }) {
  return (
    <span aria-live="polite" aria-atomic="true">
      <Badge tone={statusTone(status)}>{t(`plan.status.${status}`)}</Badge>
    </span>
  );
}

/** Jeden dzień planu: jednostka, rozpiska, km, tempa z profilu, limit tętna, status, wykonanie z dziennika. */
export function PlanDayCard({
  row,
  athlete,
  executedKm,
  raceName,
  onChanged,
  doneVariant = "ghost",
  moveTargets,
  onMove,
}: {
  row: PlanDayRow;
  athlete: Athlete;
  executedKm: number | null;
  raceName?: string;
  onChanged: () => void;
  /** „Dziś”: primary (główna akcja ekranu); dzisiejszy wiersz planu: secondary; pozostałe dni: ghost (lista nie „krzyczy”). */
  doneVariant?: "primary" | "secondary" | "ghost";
  /** Free days of this week the session can be moved to (core `plannedMoveOptions`); omitted = no move action. */
  moveTargets?: readonly MoveOption[];
  /** Called with the chosen date; the parent saves, announces and offers undo. */
  onMove?: (toDate: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const code = catalogCodeFromId(row.catalog_unit_id);
  const unit = code ? getUnit(code) : undefined;
  const race = isRaceDay(row);
  const paces = race ? null : dayPaceText(row.intensity, code, athlete.zones.t10k);
  const hr = row.hr_limit ?? dayHrLimit(code, athlete.zones.hr?.zones, row.intensity);
  const head = planDayHeadline(row, raceName);

  const change = useSave();
  // Someone else (a coach) changed the day since it was loaded: the action was refused, the card shows the new version.
  const [stale, setStale] = useState(false);

  async function setStatus(status: PlanDayStatus) {
    setStale(false);
    if (await change.run(() => repos().plan.setStatus(row.id, status))) onChanged();
  }

  if (editing && !race) {
    return (
      <DayForm
        initial={{ workout: workoutFormOfRow(row), note: row.athlete_note ?? "" }}
        noUnit={code ? undefined : head.text}
        row={row}
        currentText={planDayLine(row, raceName)}
        onCancel={() => setEditing(false)}
        onSave={async ({ workout, note }) => {
          // The note alone never needs the version check; a new workout must not replace one the athlete has not seen.
          const changed = !sameWorkout(workout, workoutFormOfRow(row));
          const fields = changed ? editedWorkoutFields(workout, row, workoutAthlete(athlete), durationLabel) : null;
          try {
            await repos().plan.update(row.id, { ...fields, athlete_note: note || null }, changed ? row : undefined);
          } catch (error) {
            if (!(error instanceof RowChangedError)) throw error;
            onChanged();
            return "changed";
          }
          setEditing(false);
          onChanged();
          return "saved";
        }}
      />
    );
  }

  return (
    <article className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {race ? <Badge tone="accent">{t("plan.day.race")}</Badge> : null}
        <h3 className="text-md font-semibold text-ink">{head.text}</h3>
        {head.km !== null ? <span className="font-numeric text-md text-ink">{formatKm(head.km)} km</span> : null}
        <DayStatusBadge status={row.status} />
      </div>
      {head.catalog ? (
        <Link
          href={`/katalog/${head.catalog.slug}`}
          aria-label={t("plan.day.catalogLabel", { code: head.catalog.code, name: head.catalog.name ? `: ${head.catalog.name}` : "" })}
          className="-my-1 flex min-h-9 w-fit items-center gap-1.5 text-sm pointer-coarse:min-h-11 text-muted underline-offset-2 hover:text-ink hover:underline"
        >
          <Badge size="xs" className="font-semibold">{head.catalog.code}</Badge>
          {head.catalog.name ? <span>{head.catalog.name}</span> : null}
        </Link>
      ) : null}
      {paces || hr ? (
        <p className="font-numeric text-sm text-ink">
          {paces}
          {paces && hr ? " · " : null}
          {hr ? t("plan.day.hrLimit", { bpm: hr }) : null}
        </p>
      ) : !race && unit && unit.paceZones.length > 0 ? (
        <p className="text-sm text-muted">{t("plan.day.noPaces")}</p>
      ) : null}
      {row.coach_note ? <CoachNote text={row.coach_note} /> : null}
      <DayOwnText row={row} />
      {executedKm !== null ? (
        <p className="text-sm text-ok">{t("plan.day.executed", { km: formatKm(executedKm) })}</p>
      ) : null}
      {row.athlete_note ? <p className="text-sm text-muted">{row.athlete_note}</p> : null}
      {row.description && planDayOwnText(row) === null ? (
        <details className="text-sm text-muted">
          <summary className="flex min-h-9 cursor-pointer items-center font-medium pointer-coarse:min-h-11">{t("plan.day.details")}</summary>
          <p className="max-w-prose whitespace-pre-line pt-1">{row.description}</p>
        </details>
      ) : null}
      {/* Na wierzchu tylko „Zrobione”; status, edycja, usuwanie i eksport na zegarek są pod „Więcej”, żeby tydzień mieścił się na ekranie. */}
      {change.error ? (
        <p role="alert" className="text-sm text-warn">
          {t("plan.day.changeError")}
        </p>
      ) : null}
      {stale ? (
        <p role="alert" className="text-sm text-warn">
          {t("plan.day.removeChanged")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
        {row.status === "planned" ? (
          <Button variant={doneVariant} size="sm" onClick={() => setStatus("done")}>
            <Icon name="check" size={16} />
            {t("plan.today.markDone")}
          </Button>
        ) : null}
        <details className="group min-w-0">
          <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 rounded-pill px-3 text-sm font-semibold text-muted hover:bg-lane hover:text-ink pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
            {t("plan.day.more")}
            <Icon name="chevronRight" size={16} className="transition-transform group-open:rotate-90" />
          </summary>
          <div className="flex flex-col gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t("plan.day.statusLabel")}
                value={row.status}
                onChange={(e) => setStatus(e.target.value as PlanDayStatus)}
                className="min-h-9 rounded-control border border-line-strong bg-surface px-3 text-sm text-ink focus-visible:border-accent focus-visible:outline-offset-0 pointer-coarse:min-h-11"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`plan.status.${s}`)}
                  </option>
                ))}
              </select>
              {!race ? (
                <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                  {t("plan.day.edit")}
                </Button>
              ) : null}
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  setStale(false);
                  const ok = await change.run(async () => {
                    try {
                      await repos().plan.remove(row.id, row);
                    } catch (error) {
                      if (!(error instanceof RowChangedError)) throw error;
                      setStale(true);
                    }
                  });
                  if (ok) onChanged();
                }}
              >
                {t("plan.day.remove")}
              </Button>
            </div>
            {!race && onMove && moveTargets && row.status === "planned" ? (
              moveTargets.length > 0 ? (
                <div role="group" aria-label={t("plan.adapt.moveLabel")} className="flex flex-col gap-1.5">
                  <span className="text-sm text-muted">{t("plan.adapt.moveLabel")}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {moveTargets.map((o) => (
                      <Button key={o.date} variant="secondary" size="sm" onClick={() => onMove(o.date)}>
                        {o.flag === "adjacent-hard" ? t("plan.adapt.chooseDayCaution", { day: dayLabel(o.date) }) : dayLabel(o.date)}
                      </Button>
                    ))}
                  </span>
                  <span className="text-sm text-muted">{t(isFromCoach(row) ? "plan.adapt.moveCoach" : "plan.adapt.moveDrag")}</span>
                </div>
              ) : (
                <p className="text-sm text-muted">{t("plan.adapt.moveNone")}</p>
              )
            ) : null}
            {!race ? <WorkoutExport row={row} athlete={athlete} /> : null}
          </div>
        </details>
      </div>
    </article>
  );
}
