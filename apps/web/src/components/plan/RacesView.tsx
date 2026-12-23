"use client";

import { useState } from "react";
import { isIsoDate, todayLocal } from "@wydolni/core/calendar";
import { checkRaceSpacing } from "@wydolni/core/generator";
import { formatKm, formatTimeRange } from "@wydolni/core/plan-week";
import { splits } from "@wydolni/core/activity-analysis";
import { pacingPlan, proposeZonesFromRace, resultVsPrediction, type RacePredictionResult } from "@wydolni/core/race-plan";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { createActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { readPaceZones } from "@wydolni/data/profile";
import { raceKm, readPacing, type RacePriority, type RaceResultRow, type RaceRow } from "@wydolni/data/races";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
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
import { dayLabel, parseDecimal, parseIntOrNull, parseTime } from "./format";
import {
  DISTANCE_CHOICES,
  type DistanceChoice,
  type History,
  athleteBasis,
  calibrationOf,
  daysTo,
  distanceChoice,
  predictionFor,
} from "./race-logic";
import { Badge, Checkbox, Loading, SectionTitle, Select } from "./ui";
import { blockLink } from "./GeneratorPanel";
import { SeasonCard } from "./SeasonCard";
import { Notice } from "@/components/ui/Notice";

interface RacesData {
  athlete: Athlete;
  races: RaceRow[];
  results: RaceResultRow[];
  history: History;
}

async function loadRaces(today: string): Promise<RacesData> {
  const r = repos().races;
  const [athlete, races, results, history] = await Promise.all([loadAthlete(today), r.list(), r.allResults(), r.calibrationHistory()]);
  return { athlete, races, results, history };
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

  const basis = athleteBasis(data.athlete.zonesRow);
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
  const calibration = calibrationOf(data.history);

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

      {editing === "new" ? <RaceForm athlete={data.athlete} history={data.history} onDone={done} onCancel={() => setEditing(null)} /> : null}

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
              <RaceForm key={race.id} race={race} athlete={data.athlete} history={data.history} onDone={done} onCancel={() => setEditing(null)} />
            ) : (
              <RaceCard
                key={race.id}
                race={race}
                today={today}
                prediction={predictionFor(race, basis, data.history)}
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

      {past.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="races-past">
          <SectionTitle size="lg" id="races-past">{t("races.past")}</SectionTitle>
          {past.map((race) =>
            editing === race.id ? (
              <RaceForm key={race.id} race={race} athlete={data.athlete} history={data.history} onDone={done} onCancel={() => setEditing(null)} />
            ) : (
              <RaceCard
                key={race.id}
                race={race}
                today={today}
                prediction={predictionFor(race, basis, data.history)}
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

      {data.races.length > 0 ? (
        <Card className="flex flex-col gap-2">
          <SectionTitle>{t("races.calibration.title")}</SectionTitle>
          {calibration ? (
            <>
              <p className="text-md text-ink">
                {tp("races.calibration.summary", calibration.count, {
                  within: calibration.within,
                  slower: calibration.slower,
                  faster: calibration.faster,
                })}
              </p>
              <p className="text-md text-ink">
                {t("races.calibration.factor", {
                  pct: formatKm(Math.abs(calibration.factor - 1) * 100),
                  direction: calibration.factor >= 1 ? t("races.calibration.slower") : t("races.calibration.faster"),
                })}{" "}
                {calibration.count >= 2 ? t("races.calibration.applied") : t("races.calibration.notYet")}
              </p>
            </>
          ) : (
            <p className="text-md text-muted">{t("races.calibration.notYet")}</p>
          )}
        </Card>
      ) : null}
    </>
  );
}

// --- formularz startu ----------------------------------------------------------------------

function RaceForm({
  race,
  athlete,
  history,
  onDone,
  onCancel,
}: {
  race?: RaceRow;
  athlete: Athlete;
  history: History;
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
  const [goal, setGoal] = useState(race?.goal_time_s ? formatDuration(race.goal_time_s) : "");
  const [elevation, setElevation] = useState(pacing.elevationGainM ? String(pacing.elevationGainM) : "");
  const [location, setLocation] = useState(race?.location ?? "");
  const [notes, setNotes] = useState(race?.notes ?? "");
  const [submitted, setSubmitted] = useState(false);

  const km = choice === "other" ? parseDecimal(otherKm) : DISTANCE_CHOICES[choice];
  const goalS = goal.trim() === "" ? null : parseTime(goal);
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
    const basis = athleteBasis(athlete.zonesRow);
    const draft = { distance_m: km * 1000, pacing_plan: elev ? { elevationGainM: elev } : null } as RaceRow;
    const prediction = predictionFor(draft, basis, history);
    const pacingData = {
      ...(prediction ? { prediction: prediction.range } : {}),
      ...(basis ? { basis } : {}),
      ...(elev ? { elevationGainM: elev } : {}),
    };
    const r = repos().races;
    setSaveError(false);
    try {
      if (race) {
        await r.update(race.id, {
          name: name.trim(),
          race_date: date,
          distance_m: Math.round(km * 10000) / 10,
          priority,
          goal_time_s: goalS,
          location: location.trim() || null,
          notes: notes.trim() || null,
        });
        // po starcie prognoza zostaje z dnia przed startem (kalibracja)
        if (race.status === "planned") await r.setPacing(race.id, pacingData, prediction?.targetS ?? null);
      } else {
        await r.add({
          name,
          raceDate: date,
          distanceKm: km,
          priority,
          goalTimeS: goalS,
          location: location.trim() || null,
          notes: notes.trim() || null,
          pacing: pacingData,
          predictedTimeS: prediction?.targetS ?? null,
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
        <Field label={t("races.form.goal")} hint={t("races.form.goalHint")} numeric value={goal} onChange={(e) => setGoal(e.target.value)} error={errors.goal} />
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
  prediction,
  hrmax,
  result,
  athlete,
  onEdit,
  onChanged,
}: {
  race: RaceRow;
  today: string;
  prediction: RacePredictionResult | null;
  hrmax: number | null;
  result: RaceResultRow | null;
  athlete: Athlete;
  onEdit: () => void;
  onChanged: () => void;
}) {
  const [showPacing, setShowPacing] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const del = useSave();
  const days = daysTo(today, race.race_date);
  const km = raceKm(race);
  const stored = readPacing(race.pacing_plan).prediction;
  const finished = race.status === "finished";
  // Po starcie pokazujemy prognozę zapisaną przed startem (to ją kalibrujemy), przed — aktualną.
  const range = finished ? (stored ?? prediction?.range ?? null) : (prediction?.range ?? stored ?? null);
  const countdown =
    days > 0 ? tp("races.card.countdown", days) : days === 0 ? t("races.card.today") : tp("races.card.ago", -days);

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
            {dayLabel(race.race_date)} {race.race_date.slice(0, 4)} · <span className="font-numeric">{formatKm(km, 2)} km</span> · {countdown}
          </p>
        </div>
        <Badge tone={priorityTone(race.priority)}>{t(`races.priority.${race.priority}`)}</Badge>
      </div>

      <div className="flex flex-wrap gap-x-8 gap-y-2">
        {range ? (
          <p className="text-md text-ink">
            {prediction?.calibrated && !finished ? t("races.card.predictionCalibrated") : t("races.card.prediction")}:{" "}
            <span className="font-numeric font-semibold">{formatTimeRange(range)}</span>
            {prediction && prediction.courseS > 0 && !finished ? (
              <span className="text-muted"> ({t("races.card.course", { s: Math.round(prediction.courseS) })})</span>
            ) : null}
          </p>
        ) : (
          <p className="text-md text-muted">{t("races.card.noPrediction")}</p>
        )}
        {race.goal_time_s ? (
          <p className="text-md text-ink">
            {t("races.card.goal")}: <span className="font-numeric font-semibold">{formatDuration(race.goal_time_s)}</span>
          </p>
        ) : null}
      </div>

      {result ? <ResultSummary race={race} result={result} range={stored ?? null} athlete={athlete} onChanged={onChanged} /> : null}

      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/app/starty/${race.id}`} variant="secondary">
          {t("races.hub.open")}
        </ButtonLink>
        {range && !finished && days >= 0 ? (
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
          message={t("races.card.removeConfirm", { name: race.name })}
          onConfirm={remove}
          onCancel={() => setConfirmingRemove(false)}
        />
      </div>
      {del.error ? (
        <p role="alert" className="text-sm text-bad">
          {t("races.card.removeError")}
        </p>
      ) : null}

      {showPacing && range ? <PacingTable distanceKm={km} range={range} goalS={race.goal_time_s} hrmax={hrmax} /> : null}
      {showResult ? (
        <ResultForm
          race={race}
          result={result}
          fallbackRange={prediction?.range ?? null}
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
  range,
  goalS,
  hrmax,
}: {
  distanceKm: number;
  range: { fast: number; slow: number };
  goalS?: number | null;
  hrmax: number | null;
}) {
  const plan = pacingPlan({ distanceKm, range, ...(hrmax ? { hrmax } : {}) });
  if (!plan) return null;
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <ul className="flex flex-col gap-1 text-md text-ink">
        <li>{t("races.pacing.targetPrediction", { time: formatDuration(plan.targetS), pace: formatPace(plan.paceSecPerKm) })}</li>
        <li>{t("races.pacing.firstKm", { pace: formatPace(plan.firstKmLimit) })}</li>
        {plan.hrLimit ? <li>{t("races.pacing.hr", { km: plan.hrLimit.untilKm, bpm: plan.hrLimit.bpm })}</li> : null}
        <li className="text-muted">{t("races.pacing.markers")}</li>
        {goalS ? (
          <li className="text-muted">
            {t("races.card.goal")}: <span className="font-numeric">{formatDuration(goalS)}</span>
          </li>
        ) : null}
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

// --- wynik i kalibracja ---------------------------------------------------------------------

export function ResultForm({
  race,
  result,
  fallbackRange,
  activity = null,
  onSaved,
}: {
  race: RaceRow;
  result: RaceResultRow | null;
  fallbackRange: { fast: number; slow: number } | null;
  /** bieg z dnia startu z dziennika — podpowiada czas i zapisuje splity przy wyniku */
  activity?: ActivityRow | null;
  onSaved: () => void;
}) {
  const [time, setTime] = useState(result ? formatDuration(result.official_time_s) : "");
  const [place, setPlace] = useState(result?.place_overall ? String(result.place_overall) : "");
  const [lessons, setLessons] = useState(result?.lessons ?? "");
  const [submitted, setSubmitted] = useState(false);
  const timeS = parseTime(time);
  const error = (submitted || time !== "") && timeS === null ? t("races.result.timeError") : undefined;
  const { ref, attempt } = useFocusFirstError<HTMLDivElement>(error ? 1 : 0);

  const [saveError, setSaveError] = useState(false);
  const saving = useSave();

  async function save() {
    setSubmitted(true);
    if (timeS === null) return attempt();
    setSaveError(false);
    try {
      const r = repos().races;
      // Bez prognozy zapisanej przed startem zapisujemy bieżącą — inaczej start nie wejdzie do kalibracji.
      const pacing = readPacing(race.pacing_plan);
      if (!pacing.prediction && fallbackRange) await r.setPacing(race.id, { ...pacing, prediction: fallbackRange });
      // splity z dziennika zapisujemy przy wyniku (km | dystans | czas | tętno) — zostają, gdy trening zniknie
      const stream = activity ? await createActivitiesRepo(getStore()).getStream(activity.id) : null;
      const rows = stream
        ? splits(stream.samples).map((s) => ({ km: s.index, distance_m: Math.round(s.distanceM), time_s: Math.round(s.durationS), avg_hr: s.avgHr }))
        : null;
      await r.setResult(race.id, {
        officialTimeS: timeS,
        placeOverall: parseIntOrNull(place),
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
        <Field label={t("races.result.place")} inputMode="numeric" numeric value={place} onChange={(e) => setPlace(e.target.value)} />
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
  range,
  athlete,
  onChanged,
}: {
  race: RaceRow;
  result: RaceResultRow;
  range: { fast: number; slow: number } | null;
  athlete: Athlete;
  onChanged: () => void;
}) {
  const [accepted, setAccepted] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const current = athlete.zones.t10k;
  const proposal = proposeZonesFromRace({ distanceKm: raceKm(race), timeS: result.official_time_s, currentT10k: current });
  const verdict = range ? resultVsPrediction(range, result.official_time_s) : null;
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
        {verdict ? (
          <Badge tone={verdict === "within" ? "ok" : verdict === "faster" ? "accent" : "warn"}>
            {t(`races.result.${verdict}` as MessageKey)}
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
