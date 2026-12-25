"use client";

import { useState } from "react";
import { addDays, isIsoDate, todayLocal } from "@wydolni/core/calendar";
import { checkRaceSpacing } from "@wydolni/core/generator";
import { raceGoalGap } from "@wydolni/core/goals";
import { formatKm } from "@wydolni/core/plan-week";
import { splits } from "@wydolni/core/activity-analysis";
import { pacingPlan, proposeZonesFromRace } from "@wydolni/core/race-plan";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { createActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { createGoalsRepo, raceGoalS, raceTargetS, type GoalRow } from "@wydolni/data/goals";
import { plannedRaceDay, type PlanDayRow } from "@wydolni/data/plan";
import { readPaceZones } from "@wydolni/data/profile";
import { raceKm, readPacing, type RacePriority, type RaceResultRow, type RaceRow } from "@wydolni/data/races";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { ErrorSummary, useFocusFirstError } from "@/components/ui/FormErrors";
import { downloadCalendar } from "@/components/race/ical";
import { useSave } from "@/components/ui/useSave";
import { CsvDownloadButton } from "@/components/ui/CsvDownloadButton";
import { getStore } from "@/lib/data";
import { type Athlete, loadAthlete, repos, useLocalData } from "./data";
import { dayLabel, dayMonth, parseDecimal, parseIntOrNull, parseRaceTime, parseTime } from "./format";
import {
  DISTANCE_CHOICES,
  type DistanceChoice,
  countdownText,
  daysTo,
  distanceChoice,
} from "./race-logic";
import { GoalsTargetNote } from "./GoalsTargetNote";
import { Badge, Checkbox, Loading, SectionTitle, Select } from "./ui";
import { blockLink } from "./GeneratorPanel";
import { SeasonCard } from "./SeasonCard";
import { Notice } from "@/components/ui/Notice";

interface RacesData {
  athlete: Athlete;
  races: RaceRow[];
  results: RaceResultRow[];
  /** aktywne cele — czas na start mógł zostać wpisany w Celach */
  goals: GoalRow[];
  /** plan days to come (a race moved in the calendar may still be on its old day there) */
  days: PlanDayRow[];
}

async function loadRaces(today: string): Promise<RacesData> {
  const { races: r, plan } = repos();
  const [athlete, races, results, goals, days] = await Promise.all([
    loadAthlete(today),
    r.list(),
    r.allResults(),
    createGoalsRepo(getStore()).active(),
    plan.listRange(today, addDays(today, 2 * 366)),
  ]);
  return { athlete, races, results, goals, days };
}

export function RacesView() {
  const { data, today, error, reload } = useLocalData(loadRaces);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [withPlan, setWithPlan] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  if (!data || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="list" />;

  async function exportCalendar() {
    const days = withPlan ? await repos().plan.all() : [];
    const count = downloadCalendar(data!.races, days.filter((d) => d.day >= today!), "wydolni-starty");
    setExported(count > 0 ? tp("races.ical.done", count) : t("races.ical.none"));
  }

  const upcoming = data.races.filter((r) => r.race_date >= today && r.status === "planned");
  const past = data.races.filter((r) => !(r.race_date >= today && r.status === "planned")).reverse();
  const spacing = checkRaceSpacing(
    upcoming.concat(past.filter((r) => r.status === "finished")).map((r) => ({
      id: r.id,
      date: r.race_date,
      distanceKm: raceKm(r),
      priority: r.priority,
      name: r.name,
    })),
  ).filter((w) => upcoming.some((r) => r.id === w.raceId));

  const done = () => {
    setEditing(null);
    reload();
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        {editing === null ? <Button onClick={() => setEditing("new")}>{t("races.add")}</Button> : null}
        {data.races.length > 0 ? (
          <>
            <Button variant="secondary" onClick={exportCalendar}>
              {t("races.ical.export")}
            </Button>
            <Checkbox label={t("races.ical.withPlan")} checked={withPlan} onChange={(e) => {
                setWithPlan(e.target.checked);
                setExported(null);
              }} />
            <CsvDownloadButton kind="races">{t("races.exportCsv")}</CsvDownloadButton>
          </>
        ) : null}
      </div>
      {exported ? (
        <p className="text-sm text-muted" role="status">
          {exported}
        </p>
      ) : null}

      {editing === "new" ? <RaceForm onDone={done} onCancel={() => setEditing(null)} /> : null}

      {spacing.length > 0 ? (
        <Notice title={t("races.spacing.title")} tone="warn">
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {spacing.map((w) => (
              <li key={w.raceId}>{w.message}</li>
            ))}
          </ul>
          <p className="text-sm text-muted">{t("races.spacing.hint")}</p>
        </Notice>
      ) : null}

      <SeasonCard races={upcoming} today={today} />

      {data.races.length === 0 && editing === null ? (
        <Card>
          <EmptyState variant="page" title={t("races.emptyTitle")} icon="races" text={t("races.empty")} action={<Button size="sm" onClick={() => setEditing("new")}>{t("races.add")}</Button>} />
        </Card>
      ) : null}

      {upcoming.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="races-upcoming">
          <SectionTitle size="lg" id="races-upcoming">{t("races.upcoming")}</SectionTitle>
          {upcoming.map((race) =>
            editing === race.id ? (
              <RaceForm key={race.id} race={race} targetS={raceTargetS(race, data.goals)} goalsTargetS={raceGoalS(race.id, data.goals)} onDone={done} onCancel={() => setEditing(null)} />
            ) : (
              <RaceCard
                key={race.id}
                race={race}
                today={today}
                targetS={raceTargetS(race, data.goals)}
                hrmax={data.athlete.zonesRow?.hr_max ?? null}
                result={data.results.find((x) => x.race_id === race.id) ?? null}
                athlete={data.athlete}
                planDay={plannedRaceDay(data.days, race.id)}
                onEdit={() => setEditing(race.id)}
                onChanged={reload}
              />
            ),
          )}
        </section>
      ) : null}

      {past.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="races-past">
          <SectionTitle size="lg" id="races-past">{t("races.past")}</SectionTitle>
          {past.map((race) =>
            editing === race.id ? (
              <RaceForm key={race.id} race={race} targetS={raceTargetS(race, data.goals)} goalsTargetS={raceGoalS(race.id, data.goals)} onDone={done} onCancel={() => setEditing(null)} />
            ) : (
              <RaceCard
                key={race.id}
                race={race}
                today={today}
                targetS={raceTargetS(race, data.goals)}
                hrmax={data.athlete.zonesRow?.hr_max ?? null}
                result={data.results.find((x) => x.race_id === race.id) ?? null}
                athlete={data.athlete}
                onEdit={() => setEditing(race.id)}
                onChanged={reload}
              />
            ),
          )}
        </section>
      ) : null}
    </>
  );
}

// --- formularz startu ----------------------------------------------------------------------

export function RaceForm({
  race,
  targetS = null,
  goalsTargetS = null,
  onDone,
  onCancel,
}: {
  race?: RaceRow;
  /** czas docelowy biegacza (`raceTargetS`), także wpisany w Celach */
  targetS?: number | null;
  /** aktywny cel z Celów dla tego startu (`raceGoalS`) */
  goalsTargetS?: number | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const pacing = readPacing(race?.pacing_plan);
  const initialKm = race ? raceKm(race) : null;
  const [name, setName] = useState(race?.name ?? "");
  const [date, setDate] = useState(race?.race_date ?? "");
  const [choice, setChoice] = useState<DistanceChoice>(distanceChoice(initialKm));
  const [otherKm, setOtherKm] = useState(initialKm && distanceChoice(initialKm) === "other" ? formatKm(initialKm, 3) : "");
  const [priority, setPriority] = useState<RacePriority>(race?.priority ?? "A");
  const initialGoal = targetS ? formatDuration(targetS) : "";
  const [goal, setGoalText] = useState(initialGoal);
  const [goalTouched, setGoalTouched] = useState(false);
  const setGoal = (text: string) => {
    setGoalText(text);
    setGoalTouched(true);
  };
  const [elevation, setElevation] = useState(pacing.elevationGainM ? String(pacing.elevationGainM) : "");
  const [location, setLocation] = useState(race?.location ?? "");
  const [notes, setNotes] = useState(race?.notes ?? "");
  const [submitted, setSubmitted] = useState(false);

  const km = choice === "other" ? parseDecimal(otherKm) : DISTANCE_CHOICES[choice];
  // A stored target that was not touched stays as it is, also when only the distance changes.
  const goalS = goal.trim() === "" ? null : !goalTouched ? parseTime(goal) : parseRaceTime(goal, km !== null && km >= 1 && km <= 100 ? km : null);
  const elev = elevation.trim() === "" ? null : parseIntOrNull(elevation);
  const errors = {
    name: submitted && name.trim() === "" ? t("races.form.nameError") : undefined,
    date: submitted && !isIsoDate(date) ? t("races.form.dateError") : undefined,
    km: (submitted || otherKm !== "") && (km === null || km < 1 || km > 100) ? t("races.form.distanceError") : undefined,
    goal: goal.trim() !== "" && goalS === null ? t("races.form.goalError") : undefined,
  };

  const [saveError, setSaveError] = useState(false);
  const saving = useSave();
  const errorCount = Object.values(errors).filter(Boolean).length;
  const { ref: formRef, attempt } = useFocusFirstError<HTMLDivElement>(errorCount);

  async function save() {
    setSubmitted(true);
    if (name.trim() === "" || !isIsoDate(date) || km === null || km < 1 || km > 100 || errors.goal) {
      attempt();
      return;
    }
    const distanceM = Math.round(km * 10000) / 10;
    const r = repos().races;
    setSaveError(false);
    try {
      if (race) {
        await r.update(race.id, {
          name: name.trim(),
          race_date: date,
          distance_m: distanceM,
          priority,
          // cel wpisany w Celach zostaje tam, dopóki biegacz nie zmieni go tutaj
          ...(goalTouched ? { goal_time_s: goalS } : {}),
          location: location.trim() || null,
          notes: notes.trim() || null,
        });
        const elevationGainM = elev || undefined;
        // Zapisana dawniej prognoza dotyczy starego dystansu, więc przy jego zmianie znika; poza tym danych nie ruszamy.
        if (race.status === "planned" && distanceM !== race.distance_m) await r.setPacing(race.id, elevationGainM ? { elevationGainM } : {}, null);
        else await r.setDetails(race.id, { elevationGainM });
      } else {
        await r.add({
          name,
          raceDate: date,
          distanceKm: km,
          priority,
          goalTimeS: goalS,
          location: location.trim() || null,
          notes: notes.trim() || null,
          ...(elev ? { pacing: { elevationGainM: elev } } : {}),
        });
      }
    } catch {
      // Wpisane wartości zostają w formularzu.
      setSaveError(true);
      return;
    }
    onDone();
  }

  return (
    <Card className="flex flex-col gap-4">
      <div ref={formRef} className="contents">
      <SectionTitle>{race ? t("races.form.titleEdit") : t("races.form.titleNew")}</SectionTitle>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("races.form.name")} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Field label={t("races.form.date")} type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} />
        <Select label={t("races.form.distance")} value={choice} onChange={(e) => setChoice(e.target.value as DistanceChoice)}>
          {(["k5", "k10", "hm", "marathon", "other"] as const).map((c) => (
            <option key={c} value={c}>
              {t(`races.distances.${c}`)}
            </option>
          ))}
        </Select>
        {choice === "other" ? (
          <Field label={t("races.form.distanceOther")} inputMode="decimal" numeric value={otherKm} onChange={(e) => setOtherKm(e.target.value)} error={errors.km} />
        ) : null}
        <Select label={t("races.form.priority")} hint={t("races.priorityHint")} value={priority} onChange={(e) => setPriority(e.target.value as RacePriority)}>
          {(["A", "B", "C"] as const).map((p) => (
            <option key={p} value={p}>
              {t(`races.priority.${p}`)}
            </option>
          ))}
        </Select>
        <div className="flex flex-col gap-1">
          <Field label={t("races.form.goal")} hint={t("races.form.goalHint")} numeric value={goal} onChange={(e) => setGoal(e.target.value)} error={errors.goal} />
          <GoalsTargetNote goalS={goalsTargetS} value={goal} />
        </div>
        <Field
          label={t("races.form.elevation")}
          hint={t("races.form.elevationHint")}
          inputMode="numeric"
          numeric
          value={elevation}
          onChange={(e) => setElevation(e.target.value)}
        />
        <Field label={t("races.form.location")} value={location} onChange={(e) => setLocation(e.target.value)} />
      </div>
      <Field label={t("races.form.notes")} value={notes} onChange={(e) => setNotes(e.target.value)} />
      {saveError ? (
        <p role="alert" className="text-md text-bad">
          {t("races.form.saveError")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void saving.run(save)} disabled={saving.busy}>
          {t("races.form.save")}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t("races.form.cancel")}
        </Button>
      </div>
      <ErrorSummary count={errorCount} />
      </div>
    </Card>
  );
}

// --- karta startu -----------------------------------------------------------------------------

function priorityTone(p: RacePriority) {
  return p === "A" ? "accent" : p === "B" ? "warn" : "neutral";
}

export function RaceCard({
  race,
  today,
  targetS,
  hrmax,
  result,
  athlete,
  planDay = null,
  onEdit,
  onChanged,
}: {
  race: RaceRow;
  today: string;
  /** czas docelowy biegacza (`raceTargetS`); null = brak celu */
  targetS: number | null;
  hrmax: number | null;
  result: RaceResultRow | null;
  athlete: Athlete;
  /** the day of this race in the plan (`plannedRaceDay`); null = not in the plan */
  planDay?: string | null;
  onEdit: () => void;
  onChanged: () => void;
}) {
  const [showPacing, setShowPacing] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const del = useSave();
  const days = daysTo(today, race.race_date);
  const km = raceKm(race);
  const finished = race.status === "finished";

  async function remove() {
    setConfirmingRemove(false);
    if (await del.run(() => repos().races.remove(race.id))) onChanged();
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-lg font-semibold text-ink">{race.name}</h3>
          <p className="text-md text-muted">
            {dayLabel(race.race_date)} {race.race_date.slice(0, 4)} · <span className="font-numeric">{formatKm(km, 2)} km</span> · {countdownText(today, race.race_date)}
          </p>
        </div>
        <Badge tone={priorityTone(race.priority)}>{t(`races.priority.${race.priority}`)}</Badge>
      </div>

      {planDay !== null && planDay !== race.race_date ? (
        <Notice>
          <p>{t("races.card.planOldDate", { date: dayMonth(planDay) })}</p>
          <ButtonLink href={days > 7 ? blockLink(race.priority === "A" ? race.id : undefined) : "/app/plan"} variant="secondary" size="sm" className="self-start">
            {t(days > 7 ? "races.card.planAgain" : "races.card.planOpen")}
          </ButtonLink>
        </Notice>
      ) : null}

      <div className="flex flex-wrap gap-x-8 gap-y-2">
        {targetS !== null ? (
          <p className="text-md text-ink">
            {t("races.card.goal")}: <span className="font-numeric font-semibold">{formatDuration(targetS)}</span>
          </p>
        ) : !finished && days >= 0 ? (
          <p className="text-md text-muted">{t("races.card.noTarget")}</p>
        ) : null}
      </div>

      {result ? <ResultSummary race={race} result={result} targetS={targetS} athlete={athlete} onChanged={onChanged} /> : null}

      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/app/starty/${race.id}`} variant="secondary">
          {t("races.hub.open")}
        </ButtonLink>
        {targetS !== null && !finished && days >= 0 ? (
          <Button variant="secondary" aria-expanded={showPacing} onClick={() => setShowPacing((v) => !v)}>
            {showPacing ? t("races.card.hidePacing") : t("races.card.pacing")}
          </Button>
        ) : null}
        {days <= 7 || finished ? (
          <Button variant={finished ? "secondary" : "primary"} aria-expanded={showResult} onClick={() => setShowResult((v) => !v)}>
            {result ? t("races.card.editResult") : t("races.card.result")}
          </Button>
        ) : null}
        {race.priority === "A" && !finished && days > 7 ? (
          <ButtonLink href={blockLink(race.id)} variant="secondary">
            {t("races.card.planBlock")}
          </ButtonLink>
        ) : null}
        <Button variant="ghost" onClick={onEdit}>
          {t("races.card.edit")}
        </Button>
        <Button variant="danger" onClick={() => setConfirmingRemove(true)}>
          {t("races.card.remove")}
        </Button>
        <ConfirmDialog
          open={confirmingRemove}
          message={planDay === null ? t("races.card.removeConfirm", { name: race.name }) : t("races.card.removeConfirmPlan", { name: race.name, date: dayMonth(planDay) })}
          onConfirm={remove}
          onCancel={() => setConfirmingRemove(false)}
        />
      </div>
      {del.error ? (
        <p role="alert" className="text-sm text-bad">
          {t("races.card.removeError")}
        </p>
      ) : null}

      {showPacing && targetS !== null && !finished ? <PacingTable distanceKm={km} targetS={targetS} hrmax={hrmax} /> : null}
      {showResult ? (
        <ResultForm
          race={race}
          result={result}
          onSaved={() => {
            setShowResult(false);
            onChanged();
          }}
        />
      ) : null}
    </Card>
  );
}

export function PacingTable({
  distanceKm,
  targetS,
  hrmax,
}: {
  distanceKm: number;
  /** czas docelowy biegacza (s) */
  targetS: number;
  hrmax: number | null;
}) {
  const plan = pacingPlan({ distanceKm, targetS, ...(hrmax ? { hrmax } : {}) });
  if (!plan) return null;
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <ul className="flex flex-col gap-1 text-md text-ink">
        <li>{t("races.pacing.target", { time: formatDuration(plan.targetS), pace: formatPace(plan.paceSecPerKm) })}</li>
        <li>{t("races.pacing.firstKm", { pace: formatPace(plan.firstKmLimit) })}</li>
        {plan.hrLimit ? <li>{t("races.pacing.hr", { km: plan.hrLimit.untilKm, bpm: plan.hrLimit.bpm })}</li> : null}
        <li className="text-muted">{t("races.pacing.markers")}</li>
      </ul>
      <div role="region" tabIndex={0} aria-label={t("races.card.pacing")} className="max-h-[34rem] max-w-md overflow-auto rounded-control border border-line">
        <table className="w-full border-collapse text-md">
          <caption className="sr-only">{t("races.card.pacing")}</caption>
          <thead className="sticky top-0 bg-surface">
            <tr className="border-b border-line text-left text-sm text-muted">
              <th scope="col" className="px-3 py-2 font-medium">
                {t("races.pacing.marker")}
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                {t("races.pacing.pace")}
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                {t("races.pacing.total")}
              </th>
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((row) => (
              <tr key={row.marker} className="border-b border-line last:border-0 even:bg-zebra">
                <th scope="row" className="px-3 py-1.5 text-left font-numeric font-semibold">
                  {formatKm(row.marker)}
                </th>
                <td className="px-3 py-1.5 font-numeric">{formatPace(row.paceSecPerKm)}</td>
                <td className="px-3 py-1.5 font-numeric">{formatDuration(row.cumulativeS)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- wynik ---------------------------------------------------------------------

export function ResultForm({
  race,
  result,
  activity = null,
  onSaved,
}: {
  race: RaceRow;
  result: RaceResultRow | null;
  /** bieg z dnia startu z dziennika — podpowiada czas i zapisuje splity przy wyniku */
  activity?: ActivityRow | null;
  onSaved: () => void;
}) {
  const [time, setTime] = useState(result ? formatDuration(result.official_time_s) : "");
  const [place, setPlace] = useState(result?.place_overall ? String(result.place_overall) : "");
  const [lessons, setLessons] = useState(result?.lessons ?? "");
  const [submitted, setSubmitted] = useState(false);
  const timeS = parseRaceTime(time, raceKm(race));
  const error = (submitted || time !== "") && timeS === null ? t("races.result.timeError") : undefined;
  const placeOverall = parseIntOrNull(place);
  const placeError = place.trim() !== "" && !placeOverall ? t("races.result.placeError") : undefined;
  const { ref, attempt } = useFocusFirstError<HTMLDivElement>((error ? 1 : 0) + (placeError ? 1 : 0));

  const [saveError, setSaveError] = useState(false);
  const saving = useSave();

  async function save() {
    setSubmitted(true);
    if (timeS === null || placeError) return attempt();
    setSaveError(false);
    try {
      const r = repos().races;
      // splity z dziennika zapisujemy przy wyniku (km | dystans | czas | tętno) — zostają, gdy trening zniknie
      const stream = activity ? await createActivitiesRepo(getStore()).getStream(activity.id) : null;
      const rows = stream
        ? splits(stream.samples).map((s) => ({ km: s.index, distance_m: Math.round(s.distanceM), time_s: Math.round(s.durationS), avg_hr: s.avgHr }))
        : null;
      await r.setResult(race.id, {
        officialTimeS: timeS,
        placeOverall,
        lessons: lessons.trim() || null,
        ...(activity ? { activityId: activity.id, splits: rows } : {}),
      });
    } catch {
      setSaveError(true);
      return;
    }
    onSaved();
  }

  return (
    <div ref={ref} className="flex flex-col gap-4 border-t border-line pt-3">
      <h4 className="text-md font-semibold text-ink">{t("races.result.title")}</h4>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Field label={t("races.result.time")} numeric value={time} onChange={(e) => setTime(e.target.value)} error={error} />
          {activity?.duration_s && time === "" ? (
            <Button variant="ghost" className="self-start px-0" onClick={() => setTime(formatDuration(activity.elapsed_s ?? activity.duration_s ?? 0))}>
              {t("races.after.useTime", { time: formatDuration(activity.elapsed_s ?? activity.duration_s ?? 0) })}
            </Button>
          ) : null}
        </div>
        <Field label={t("races.result.place")} inputMode="numeric" numeric value={place} onChange={(e) => setPlace(e.target.value)} error={placeError} />
      </div>
      <Field label={t("races.result.lessons")} hint={t("races.result.lessonsHint")} value={lessons} onChange={(e) => setLessons(e.target.value)} />
      {saveError ? (
        <p role="alert" className="text-md text-bad">
          {t("races.result.saveError")}
        </p>
      ) : null}
      <div>
        <Button onClick={() => void saving.run(save)} disabled={saving.busy}>
          {t("races.result.save")}
        </Button>
      </div>
    </div>
  );
}

export function ResultSummary({
  race,
  result,
  targetS,
  athlete,
  onChanged,
}: {
  race: RaceRow;
  result: RaceResultRow;
  /** czas docelowy biegacza; null = sam wynik, bez porównania */
  targetS: number | null;
  athlete: Athlete;
  onChanged: () => void;
}) {
  const [accepted, setAccepted] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const current = athlete.zones.t10k;
  const proposal = proposeZonesFromRace({ distanceKm: raceKm(race), timeS: result.official_time_s, currentT10k: current });
  const gap = targetS === null ? null : raceGoalGap(targetS, result.official_time_s);
  const delta = proposal?.deltaSecPerKm ?? null;
  const same = delta !== null && Math.abs(delta) < 0.5;

  async function accept() {
    if (!proposal) return;
    const row = athlete.zonesRow;
    const km = raceKm(race);
    const kind = Math.abs(km - 10) < 0.05 ? "10k" : Math.abs(km - 5) < 0.05 ? "5k" : Math.abs(km - 21.0975) < 0.1 ? "hm" : null;
    const validFrom = todayLocal();
    setSaveError(false);
    try {
      await repos().profile.addVersion({
        validFrom: race.race_date > validFrom ? race.race_date : validFrom,
        source: "race",
        raceResultId: result.id,
        hrMax: row?.hr_max ?? null,
        lthr: row?.lthr ?? null,
        lt1Hr: row?.lt1_hr ?? null,
        lt2Hr: row?.lt2_hr ?? null,
        lt2PaceSecPerKm: row?.lt2_pace_s_per_km ?? null,
        paceZones: { basis: kind ? { kind, timeSeconds: result.official_time_s } : null, t10k: proposal.t10k },
        hrZones: row?.hr_zones ?? athlete.zones.hr,
        note: race.name,
      });
    } catch {
      setSaveError(true);
      return;
    }
    setAccepted(true);
    onChanged();
  }

  const accepted0 = accepted || readPaceZones(athlete.zonesRow?.pace_zones).t10k === proposal?.t10k;

  return (
    <div className="flex flex-col gap-2 rounded-control bg-zebra px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-md text-ink">
          {t("races.result.title")}:{" "}
          <span className="font-numeric text-lg font-semibold">{formatDuration(result.official_time_s)}</span>
        </p>
        {gap && gap.gapS !== null ? (
          <Badge tone={gap.onTrack ? "ok" : "neutral"}>
            {gap.gapS === 0
              ? t("races.result.goalEven")
              : t(gap.gapS < 0 ? "races.result.goalFaster" : "races.result.goalSlower", { time: formatDuration(Math.abs(gap.gapS)) })}
          </Badge>
        ) : null}
      </div>
      {result.lessons ? <p className="text-md text-muted">{result.lessons}</p> : null}
      {proposal ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-md text-ink">
            <span className="font-semibold">{t("races.proposal.title")}:</span> {t("races.proposal.text", { pace: formatPace(proposal.t10k) })}{" "}
            {delta !== null && !same ? (
              <span className="text-muted">{t("races.proposal.delta", { delta: `${delta > 0 ? "+" : "−"}${Math.round(Math.abs(delta))}` })}</span>
            ) : null}
          </p>
          {accepted0 ? (
            <p className="text-md text-ok" role="status">
              {t("races.proposal.accepted")}
            </p>
          ) : same ? (
            <p className="text-md text-muted">{t("races.proposal.same")}</p>
          ) : (
            <Button variant="secondary" onClick={accept}>
              {t("races.proposal.accept")}
            </Button>
          )}
        </div>
      ) : null}
      {saveError ? (
        <p role="alert" className="text-md text-bad">
          {t("races.proposal.saveError")}
        </p>
      ) : null}
    </div>
  );
}
