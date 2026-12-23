import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Alert, type TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { daysBetween, todayLocal } from "@wydolni/core/calendar";
import { parseRaceDate } from "@wydolni/core/race-week";
import { checkRaceSpacing } from "@wydolni/core/generator";
import { formatKm, formatTimeRange } from "@wydolni/core/plan-week";
import { pacingPlan, proposeZonesFromRace, resultVsPrediction } from "@wydolni/core/race-plan";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { attempt } from "@wydolni/data/attempt";
import { raceKm, readPacing, type RacePriority, type RaceResultRow, type RaceRow } from "@wydolni/data/races";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { type Athlete, type History, athleteBasis, calibrationOf, loadAthlete, predictionFor, repos, useLocalData } from "@/components/plan/data";
import { dayLabel, parseTime } from "@/components/plan/format";
import { Badge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { Row } from "@/components/ui/Row";
import { Segmented } from "@/components/ui/Segmented";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";
import { DIGITS_WITH_PUNCTUATION } from "@/components/ui/keyboard";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { UpdatedLine } from "@/components/ui/UpdatedLine";
import { Screen } from "@/components/ui/Screen";
import { SeasonCard } from "@/components/plan/SeasonCard";
import { focusFirstInvalid } from "@/lib/focus-first-invalid";

const DISTANCES = { k5: 5, k10: 10, hm: 21.0975, marathon: 42.195 } as const;
type Dist = keyof typeof DISTANCES;

async function load(today: string) {
  const [athlete, races, results, history] = await Promise.all([
    loadAthlete(today),
    repos.races.list(),
    repos.races.allResults(),
    repos.races.calibrationHistory(),
  ]);
  return { athlete, races, results, history };
}

function RaceForm({ athlete, history, onDone }: { athlete: Athlete; history: History; onDone: () => void }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [dist, setDist] = useState<Dist>("k10");
  const [priority, setPriority] = useState<RacePriority>("A");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // #2244: after a failed save the first invalid field takes focus (after the render that shows the errors).
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const dateRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [failedTries, setFailedTries] = useState(0);
  useEffect(() => {
    if (failedTries === 0) return;
    focusFirstInvalid(["name", "date"] as const, { name: name.trim() === "", date: parseRaceDate(date) === null }, { name: nameRef, date: dateRef });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only after a failed save, not while typing
  }, [failedTries]);
  async function save() {
    if (saving) return;
    setSubmitted(true);
    const raceDate = parseRaceDate(date);
    if (name.trim() === "" || raceDate === null) {
      setFailedTries((n) => n + 1);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await create(raceDate);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }
  async function create(raceDate: string) {
    const km = DISTANCES[dist];
    const basis = athleteBasis(athlete.zonesRow);
    const prediction = predictionFor({ distance_m: km * 1000, pacing_plan: null }, basis, history);
    await repos.races.add({
      name,
      raceDate,
      distanceKm: km,
      priority,
      pacing: { ...(prediction ? { prediction: prediction.range } : {}), ...(basis ? { basis } : {}) },
      predictedTimeS: prediction?.targetS ?? null,
    });
    onDone();
  }
  return (
    <Card>
      <AppText variant="title">{t("races.form.titleNew")}</AppText>
      <Field label={t("races.form.name")} marker="required" value={name} onChangeText={setName} inputRef={nameRef} error={submitted && name.trim() === "" ? t("races.form.nameError") : undefined} />
      <Field
        label={t("races.form.date")}
        hint={t("races.form.dateHint")}
        numeric
        keyboardType={DIGITS_WITH_PUNCTUATION}
        autoCorrect={false}
        value={date}
        onChangeText={setDate}
        inputRef={dateRef}
        error={submitted && parseRaceDate(date) === null ? t("races.form.dateError") : undefined}
      />
      <Segmented
        label={t("races.form.distance")}
        value={dist}
        options={(Object.keys(DISTANCES) as Dist[]).map((d) => ({ value: d, label: t(`races.distances.${d}`) }))}
        onChange={setDist}
      />
      <Segmented
        label={t("races.form.priority")}
        value={priority}
        options={(["A", "B", "C"] as const).map((p) => ({ value: p, label: p }))}
        onChange={setPriority}
      />
      <AppText variant="caption" tone="muted">
        {t("races.priorityHint")}
      </AppText>
      {failed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      <Button label={t("races.form.save")} onPress={() => void save()} disabled={saving} />
      <Button label={t("races.form.cancel")} variant="ghost" onPress={onDone} />
    </Card>
  );
}

function RaceItem({
  race,
  today,
  athlete,
  history,
  result,
  onChanged,
}: {
  race: RaceRow;
  today: string;
  athlete: Athlete;
  history: History;
  result: RaceResultRow | null;
  onChanged: () => void;
}) {
  const router = useRouter();
  const [pacingOpen, setPacingOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [time, setTime] = useState("");
  const days = daysBetween(today, race.race_date);
  const km = raceKm(race);
  const finished = race.status === "finished";
  const live = predictionFor(race, athleteBasis(athlete.zonesRow), history);
  const stored = readPacing(race.pacing_plan).prediction ?? null;
  const range = finished ? (stored ?? live?.range ?? null) : (live?.range ?? stored);
  const plan = range && pacingOpen ? pacingPlan({ distanceKm: km, range, ...(athlete.zonesRow?.hr_max ? { hrmax: athlete.zonesRow.hr_max } : {}) }) : null;
  const proposal = result ? proposeZonesFromRace({ distanceKm: km, timeS: result.official_time_s, currentT10k: athlete.zones.t10k }) : null;
  const [savingResult, setSavingResult] = useState(false);
  const [resultFailed, setResultFailed] = useState(false);
  const timeS = parseTime(time);

  async function saveResult() {
    if (timeS === null || savingResult) return;
    setSavingResult(true);
    setResultFailed(false);
    try {
      if (!stored && live) await repos.races.setPacing(race.id, { ...readPacing(race.pacing_plan), prediction: live.range });
      await repos.races.setResult(race.id, { officialTimeS: timeS });
      setResultOpen(false);
      onChanged();
    } catch {
      setResultFailed(true);
    } finally {
      setSavingResult(false);
    }
  }

  async function accept() {
    if (!proposal || !result) return;
    const row = athlete.zonesRow;
    const kind = Math.abs(km - 10) < 0.05 ? "10k" : Math.abs(km - 5) < 0.05 ? "5k" : Math.abs(km - 21.0975) < 0.1 ? "hm" : null;
    const today0 = todayLocal();
    await repos.profile.addVersion({
      validFrom: race.race_date > today0 ? race.race_date : today0,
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
    onChanged();
  }

  function remove() {
    Alert.alert(t("races.card.removeConfirm", { name: race.name }), undefined, [
      { text: t("races.form.cancel"), style: "cancel" },
      {
        text: t("races.card.remove"),
        style: "destructive",
        onPress: async () => {
          const result = await attempt(() => repos.races.remove(race.id));
          if (result.ok) onChanged();
          else Alert.alert(t("common.deleteError"));
        },
      },
    ]);
  }

  const verdict = result && stored ? resultVsPrediction(stored, result.official_time_s) : null;
  const delta = proposal?.deltaSecPerKm ?? null;

  return (
    <Card>
      <Row>
        <AppText variant="title" style={{ flexShrink: 1 }}>
          {race.name}
        </AppText>
        <Badge tone={race.priority === "A" ? "accent" : race.priority === "B" ? "warn" : "neutral"}>{race.priority}</Badge>
      </Row>
      <AppText tone="muted">
        {dayLabel(race.race_date)} · {formatKm(km, 2)} km ·{" "}
        {days > 0 ? tp("races.card.countdown", days) : days === 0 ? t("races.card.today") : tp("races.card.ago", -days)}
      </AppText>
      {range ? (
        <AppText>
          {t("races.card.prediction")}: <AppText variant="number">{formatTimeRange(range)}</AppText>
        </AppText>
      ) : (
        <AppText tone="muted">{t("races.card.noPrediction")}</AppText>
      )}
      {result ? (
        <View style={{ gap: space.xs }}>
          <Row>
            <AppText variant="label">
              {t("races.result.title")}: {formatDuration(result.official_time_s)}
            </AppText>
            {verdict ? <Badge tone={verdict === "within" ? "ok" : verdict === "faster" ? "accent" : "warn"}>{t(`races.result.${verdict}` as MessageKey)}</Badge> : null}
          </Row>
          {proposal && delta !== null && Math.abs(delta) >= 0.5 ? (
            <>
              <AppText>
                {t("races.proposal.text", { pace: formatPace(proposal.t10k) })}{" "}
                {t("races.proposal.delta", { delta: `${delta > 0 ? "+" : "−"}${Math.round(Math.abs(delta))}` })}
              </AppText>
              <Button label={t("races.proposal.accept")} variant="secondary" onPress={accept} />
            </>
          ) : null}
        </View>
      ) : null}
      <Row>
        <Button label={t("races.hub.open")} variant="secondary" onPress={() => router.push(`/start/${race.id}`)} />
        {range && !finished && days >= 0 ? (
          <Button label={pacingOpen ? t("races.card.hidePacing") : t("races.card.pacing")} variant="secondary" onPress={() => setPacingOpen((v) => !v)} />
        ) : null}
        {days <= 7 || finished ? (
          <Button label={result ? t("races.card.editResult") : t("races.card.result")} variant="secondary" onPress={() => setResultOpen((v) => !v)} />
        ) : null}
        <Button label={t("races.card.remove")} variant="danger" onPress={remove} />
      </Row>
      {plan ? (
        <View style={{ gap: space.xs }}>
          <AppText>{t("races.pacing.targetPrediction", { time: formatDuration(plan.targetS), pace: formatPace(plan.paceSecPerKm) })}</AppText>
          <AppText>{t("races.pacing.firstKm", { pace: formatPace(plan.firstKmLimit) })}</AppText>
          {plan.hrLimit ? <AppText>{t("races.pacing.hr", { km: plan.hrLimit.untilKm, bpm: plan.hrLimit.bpm })}</AppText> : null}
          {plan.rows.map((r) => (
            <Row key={r.marker} wrap={false}>
              <AppText variant="number" style={{ minWidth: 48 }}>
                {formatKm(r.marker)}
              </AppText>
              <AppText variant="number" style={{ minWidth: 64 }}>
                {formatPace(r.paceSecPerKm)}
              </AppText>
              <AppText variant="number">{formatDuration(r.cumulativeS)}</AppText>
            </Row>
          ))}
        </View>
      ) : null}
      {resultOpen ? (
        <View style={{ gap: space.sm }}>
          <Field
            label={t("races.result.time")}
            numeric
            keyboardType={DIGITS_WITH_PUNCTUATION}
            autoCorrect={false}
            value={time}
            onChangeText={setTime}
            error={time !== "" && timeS === null ? t("races.result.timeError") : undefined}
          />
          {resultFailed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
          <Button label={t("races.result.save")} onPress={() => void saveResult()} disabled={savingResult} />
        </View>
      ) : null}
    </Card>
  );
}

export default function RacesScreen() {
  const { data, today, failed, reload, refresh, refreshing, refreshFailed, updatedAt } = useLocalData(load);
  const [adding, setAdding] = useState(false);
  if (!data || !today) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState shape="cards" />}
      </Screen>
    );
  }
  const spacing = checkRaceSpacing(
    data.races.map((r) => ({ id: r.id, date: r.race_date, distanceKm: raceKm(r), priority: r.priority, name: r.name })),
  ).filter((w) => data.races.some((r) => r.id === w.raceId && r.race_date >= today));
  const calibration = calibrationOf(data.history);
  const ordered = [
    ...data.races.filter((r) => r.race_date >= today && r.status === "planned"),
    ...data.races.filter((r) => !(r.race_date >= today && r.status === "planned")).reverse(),
  ];
  return (
    <Screen refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      {updatedAt !== null && refreshFailed ? <UpdatedLine updatedAt={updatedAt} refreshFailed /> : null}
      {adding ? (
        <RaceForm
          athlete={data.athlete}
          history={data.history}
          onDone={() => {
            setAdding(false);
            reload();
          }}
        />
      ) : (
        <Button label={t("races.add")} onPress={() => setAdding(true)} />
      )}
      {spacing.length > 0 ? (
        <Notice>
          <AppText variant="label">{t("races.spacing.title")}</AppText>
          {spacing.map((w) => (
            <AppText key={w.raceId}>{w.message}</AppText>
          ))}
        </Notice>
      ) : null}
      <SeasonCard races={data.races.filter((r) => r.race_date >= today && r.status === "planned")} today={today} />
      {data.races.length === 0 && !adding ? (
        <Card>
          <EmptyState variant="page" title={t("races.emptyTitle")} icon="races" text={t("races.empty")} />
        </Card>
      ) : null}
      {ordered.map((race) => (
        <RaceItem
          key={race.id}
          race={race}
          today={today}
          athlete={data.athlete}
          history={data.history}
          result={data.results.find((r) => r.race_id === race.id) ?? null}
          onChanged={reload}
        />
      ))}
      {calibration ? (
        <Card>
          <AppText variant="title">{t("races.calibration.title")}</AppText>
          <AppText>
            {tp("races.calibration.summary", calibration.count, {
              within: calibration.within,
              slower: calibration.slower,
              faster: calibration.faster,
            })}
          </AppText>
          <AppText tone="muted">{calibration.count >= 2 ? t("races.calibration.applied") : t("races.calibration.notYet")}</AppText>
        </Card>
      ) : null}
    </Screen>
  );
}
