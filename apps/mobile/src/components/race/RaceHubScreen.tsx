import { useState } from "react";
import { View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { File } from "expo-file-system";
import { splits } from "@wydolni/core/activity-analysis";
import { decodeUtf8 } from "@wydolni/core/activity-import";
import { ActivityParseError } from "@wydolni/core/activity-model";
import { daysBetween } from "@wydolni/core/calendar";
import { courseProfile, parseCourseGpx } from "@wydolni/core/course";
import { carbsTarget, type FuelProduct } from "@wydolni/core/fueling";
import { formatKm, formatTimeRange } from "@wydolni/core/plan-week";
import { raceGoalCards } from "@wydolni/core/race-goal-cards";
import { normalizeClockTime, type RaceDayItem } from "@wydolni/core/race-day";
import { biggestLosses, raceBlockSummary, raceStrategy, splitsVsPlan } from "@wydolni/core/race-hub";
import { raceTaperCard } from "@wydolni/core/taper";
import { raceKeySessions } from "@wydolni/core/race-key-sessions";
import { raceWeekSleep } from "@wydolni/core/race-week";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { createFuelRepo, isValidFuelInput } from "@wydolni/data/fuel";
import { loadRaceHub } from "@wydolni/data/race-hub";
import { createRacesRepo, raceKm, type RaceFuelSettings } from "@wydolni/data/races";
import { shoeName } from "@wydolni/data/shoes";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { athleteBasis, loadAthlete, useLocalData } from "@/components/plan/data";
import { dayLabel } from "@/components/plan/format";
import { Badge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { Row } from "@/components/ui/Row";
import { Stat } from "@/components/ui/Stat";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { ErrorText } from "@/components/ui/ErrorText";
import { Button } from "@/components/ui/Button";
import { TextLink } from "@/components/ui/TextLink";
import { Checkbox } from "@/components/ui/Checkbox";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { DIGITS_WITH_PUNCTUATION } from "@/components/ui/keyboard";
import { Screen } from "@/components/ui/Screen";
import { store } from "@/lib/data";
import { shareRaceIcs } from "./exportRaceIcs";
import { GoalCheckCard, ReadinessCard } from "./GoalCards";
import { KeySessionsCard } from "./KeySessionsCard";
import { RaceMorningCard } from "./RaceMorningCard";
import { TaperCard } from "./TaperCard";
import { COURSE_VS_TRAINING, courseVsTrainingClimb } from "@wydolni/core/course-vs-training";
import { HILLY_URL_PARAM, HILLY_URL_VALUE } from "@wydolni/core/activity-filter";

const races = createRacesRepo(store);
const fuelRepo = createFuelRepo(store);

async function load(id: string, today: string) {
  const [hub, athlete] = await Promise.all([loadRaceHub(store, id, today), loadAthlete(today)]);
  return { hub, athlete };
}

const productLabel = (p: FuelProduct | undefined) => (!p ? "—" : p.name ? p.name : t(`races.fuel.defaults.${p.id}` as MessageKey));

const num = (text: string) => {
  const v = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null;
};

function dayItemText(item: RaceDayItem): string {
  const c = item.carbsG;
  switch (item.kind) {
    case "breakfast":
      return c ? t(item.light ? "races.day.item.breakfastLight" : "races.day.item.breakfast", c) : t("races.day.item.meal");
    case "meal":
      return c ? t("races.day.item.mealCarbs", c) : t("races.day.item.meal");
    case "snack":
      return t("races.day.item.snack", c ?? { min: 30, max: 50 });
    case "coffee":
      return t("races.day.item.coffee", { mg: item.caffeineMg ?? 0 });
    case "fluids":
      return t("races.day.item.fluids", item.fluidsMl ?? { min: 400, max: 500 });
    case "preFuel":
      return t("races.day.item.preFuel", c ?? { min: 20, max: 25 });
    case "warmup":
      return t("races.day.item.warmup", { min: item.durationMin ?? 15 });
    default:
      return t(`races.day.item.${item.kind}` as MessageKey);
  }
}

/** „Mój start” na telefonie: te same liczby co web (core `raceStrategy`), w formie listy. */
export function RaceHubScreen({ id }: { id: string }) {
  const { data, today, failed, reload } = useLocalData((d) => load(id, d), id);
  const router = useRouter();
  const [time, setTime] = useState<string | null>(null);
  const [carbs, setCarbs] = useState<string | null>(null);
  const [coffee, setCoffee] = useState<string | null>(null);
  const [weight, setWeight] = useState<string | null>(null);
  const [courseError, setCourseError] = useState<string | null>(null);
  const [icsMessage, setIcsMessage] = useState<string | null>(null);
  const [own, setOwn] = useState({ name: "", carbs: "", caffeine: "" });
  const [ownError, setOwnError] = useState(false);
  const [ownSaving, setOwnSaving] = useState(false);
  const [ownSaveFailed, setOwnSaveFailed] = useState(false);
  if (!data || !today) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState />}
      </Screen>
    );
  }
  const { hub, athlete } = data;
  if (!hub) {
    return (
      <Screen>
        <AppText>{t("races.hub.notFound")}</AppText>
      </Screen>
    );
  }

  const { race, pacing, result } = hub;
  const km = raceKm(race);
  const finished = race.status === "finished";
  const days = daysBetween(today, race.race_date);
  // Course climb vs the user's recent runs (#2222); not after the race.
  const vsTraining = finished || days < 0 ? null : courseVsTrainingClimb({ distanceKm: km, gainM: pacing.elevationGainM }, hub.recentRuns, today);
  const fuel = pacing.fuel;
  const s = raceStrategy({
    distanceKm: km,
    basis: athleteBasis(athlete.zonesRow),
    history: hub.history,
    ...(pacing.elevationGainM ? { elevationGainM: pacing.elevationGainM } : {}),
    coursePoints: pacing.course?.points ?? null,
    goalS: race.goal_time_s,
    storedPrediction: pacing.prediction ?? null,
    finished,
    hrmax: athlete.zonesRow?.hr_max ?? null,
    startTime: pacing.startTime ?? null,
    fuel: fuel ?? null,
    products: hub.products,
    weightKg: fuel?.weightKg ?? hub.latestWeightKg,
  });
  const block = raceBlockSummary({ raceDate: race.race_date, today, days: hub.planDays, executed: hub.executed, previousRaceDate: hub.previousRaceDate });
  const sleep = finished ? null : raceWeekSleep(hub.sleepNights, race.race_date, today);
  const keySessions = finished ? null : raceKeySessions({ raceDate: race.race_date, today, runs: hub.recentRuns, planDays: hub.planDays });
  const taper = raceTaperCard({ priority: race.priority, finished, raceDate: race.race_date, today, days: hub.planDays, level: athlete.level });
  const goalCards = raceGoalCards({
    priority: race.priority,
    finished,
    goalS: race.goal_time_s ?? null,
    distanceKm: km,
    days,
    today,
    runs: hub.recentRuns,
  });
  const target = s.targetS ? carbsTarget(s.targetS) : null;
  const byId = new Map(hub.products.map((p) => [p.id, p]));
  const selected = new Set(fuel?.productIds ?? []);
  const splitRows = hub.samples ? splitsVsPlan(splits(hub.samples), s.pacing?.rows ?? null) : [];
  const losses = biggestLosses(splitRows);

  async function saveFuel(patch: Partial<RaceFuelSettings>) {
    const next: RaceFuelSettings = { productIds: fuel?.productIds ?? [], ...fuel, ...patch };
    for (const key of Object.keys(patch) as (keyof RaceFuelSettings)[]) if (patch[key] === undefined) delete next[key];
    await races.setDetails(race.id, { fuel: next });
    reload();
  }

  async function pickCourse() {
    setCourseError(null);
    const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    try {
      let bytes: Uint8Array;
      if (asset.file) bytes = new Uint8Array(await asset.file.arrayBuffer());
      else {
        const file = new File(asset.uri);
        try {
          bytes = new Uint8Array(await file.arrayBuffer());
        } finally {
          try {
            file.delete();
          } catch {
            // kopia już usunięta
          }
        }
      }
      const track = parseCourseGpx(decodeUtf8(bytes));
      const raw = courseProfile(track);
      if (!raw) {
        setCourseError(t("races.course.error.NO_ELEVATION"));
        return;
      }
      await races.setDetails(race.id, {
        course: { points: raw.points, sourceDistanceM: raw.distanceM, name: track.name },
        elevationGainM: raw.gainM,
        elevationLossM: raw.lossM,
      });
      reload();
    } catch (e) {
      const code = e instanceof ActivityParseError ? e.code : "other";
      setCourseError(t((code === "EMPTY" || code === "NOT_GPX" ? `races.course.error.${code}` : "races.course.error.other") as MessageKey));
    }
  }

  async function addOwn() {
    if (ownSaving) return;
    const input = { name: own.name, kind: "gel" as const, carbsG: num(own.carbs) ?? NaN, caffeineMg: own.caffeine.trim() === "" ? 0 : (num(own.caffeine) ?? NaN) };
    if (!isValidFuelInput(input)) {
      setOwnError(true);
      return;
    }
    setOwnSaving(true);
    setOwnSaveFailed(false);
    try {
      await fuelRepo.add(input);
    } catch {
      setOwnSaveFailed(true);
      setOwnSaving(false);
      return;
    }
    setOwnSaving(false);
    setOwn({ name: "", carbs: "", caffeine: "" });
    setOwnError(false);
    reload();
  }

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Row>
          <AppText variant="heading" style={{ flexShrink: 1 }}>
            {race.name}
          </AppText>
          <Badge tone={race.priority === "A" ? "accent" : race.priority === "B" ? "warn" : "neutral"}>{race.priority}</Badge>
        </Row>
        <AppText tone="muted">
          {dayLabel(race.race_date)} · {formatKm(km, 2)} km{race.location ? ` · ${race.location}` : ""}
        </AppText>
        <AppText variant="label">
          {days > 0 ? tp("races.hub.countdownDays", days) : days === 0 ? t("races.hub.raceToday") : tp("races.card.ago", -days)}
        </AppText>
      </View>

      <Card>
        <AppText variant="title">{t("races.hub.goalPrediction")}</AppText>
        <AppText>
          {t("races.card.goal")}: {race.goal_time_s ? <AppText variant="number">{formatDuration(race.goal_time_s)}</AppText> : t("races.hub.noGoal")}
        </AppText>
        {s.range ? (
          <AppText>
            {t("races.card.prediction")}: <AppText variant="number">{formatTimeRange(s.range)}</AppText>
          </AppText>
        ) : (
          <AppText tone="muted">{t("races.card.noPrediction")}</AppText>
        )}
        {s.targetS === null ? <AppText tone="muted">{t("races.hub.noTarget")}</AppText> : null}
        <Field
          label={t("races.hub.startTime")}
          hint={t("races.hub.startTimeHint")}
          numeric
          keyboardType={DIGITS_WITH_PUNCTUATION}
          autoCorrect={false}
          maxLength={5}
          placeholder={t("races.hub.startTimePlaceholder")}
          value={time ?? pacing.startTime ?? ""}
          onChangeText={setTime}
          error={time !== null && time.trim() !== "" && normalizeClockTime(time) === null ? t("races.hub.startTimeError") : undefined}
        />
        {time !== null ? (
          <Button
            label={t("races.hub.save")}
            variant="secondary"
            onPress={async () => {
              const v = time.trim() === "" ? undefined : normalizeClockTime(time);
              if (v === null) return;
              await races.setDetails(race.id, { startTime: v });
              setTime(null);
              reload();
            }}
          />
        ) : null}
        <Button
          label={t("races.ical.share")}
          variant="secondary"
          onPress={async () => {
            const result = await shareRaceIcs(race);
            setIcsMessage(result.kind === "error" ? t("races.ical.shareError") : result.kind === "unavailable" ? t("races.ical.shareUnavailable") : null);
          }}
        />
        {icsMessage ? <ErrorText>{icsMessage}</ErrorText> : null}
      </Card>

      {!finished ? <RaceMorningCard startTime={pacing.startTime ?? null} /> : null}
      {sleep ? (
        <Card testID="race-sleep">
          <AppText variant="title">{t("races.hub.sleep.title")}</AppText>
          <AppText>{t("races.hub.sleep.line", { avg: formatKm(sleep.avgHours), usual: formatKm(sleep.usualHours), diff: sleep.diffMin })}</AppText>
        </Card>
      ) : null}
      {taper ? <TaperCard preview={taper} /> : null}
      {keySessions ? <KeySessionsCard sessions={keySessions} /> : null}
      {goalCards.readiness && race.goal_time_s ? <ReadinessCard readiness={goalCards.readiness} goalS={race.goal_time_s} /> : null}
      {goalCards.goalCheck && race.goal_time_s ? <GoalCheckCard check={goalCards.goalCheck} goalS={race.goal_time_s} /> : null}

      {finished || days <= 0 ? (
        <Card>
          <AppText variant="title">{t("races.after.title")}</AppText>
          {result ? (
            <AppText>
              {t("races.result.title")}: <AppText variant="number">{formatDuration(result.official_time_s)}</AppText>
            </AppText>
          ) : null}
          {hub.activity ? (
            <AppText>
              {t("races.after.activity", {
                title: hub.activity.title ?? "—",
                km: formatKm((hub.activity.distance_m ?? 0) / 1000, 2),
                time: formatDuration(hub.activity.duration_s ?? 0),
              })}
            </AppText>
          ) : (
            <AppText tone="muted">{t("races.after.noActivity")}</AppText>
          )}
          {splitRows.map((r) => (
            <Row key={r.km} wrap={false}>
              <AppText variant="number" style={{ minWidth: 44 }}>
                {formatKm(r.km)}
              </AppText>
              <AppText variant="number" style={{ minWidth: 56 }}>
                {formatPace(r.actualPace)}
              </AppText>
              <AppText variant="number" tone="muted">
                {r.deltaPace !== null ? `${r.deltaPace > 0 ? "+" : r.deltaPace < 0 ? "−" : ""}${Math.abs(Math.round(r.deltaPace))} s` : ""}
              </AppText>
            </Row>
          ))}
          {splitRows.length > 0 && s.pacing ? (
            <AppText>
              {losses.length > 0 ? t("races.after.losses", { list: losses.slice(0, 4).map((l) => formatKm(l.km)).join(", ") }) : t("races.after.noLosses")}
            </AppText>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <AppText variant="title">{t("races.course.title")}</AppText>
        {s.profile ? (
          <>
            <Row>
              <Stat grid label={t("races.course.gain")} value={`${s.profile.gainM} m`} />
              <Stat grid label={t("races.course.loss")} value={`${s.profile.lossM} m`} />
            </Row>
            <AppText variant="caption" tone="muted">
              {t("races.course.scaled", { km: formatKm(km, 2) })}
              {s.prediction && Math.round(s.prediction.courseS) !== 0
                ? ` ${t("races.course.correction", { sign: s.prediction.courseS > 0 ? "+" : "−", s: Math.abs(Math.round(s.prediction.courseS)) })}`
                : ""}
            </AppText>
          </>
        ) : (
          <AppText tone="muted">{t("races.course.lead")}</AppText>
        )}
        {vsTraining ? (
          <AppText>
            {t("races.course.vsTraining", {
              course: vsTraining.coursePerKm,
              weeks: COURSE_VS_TRAINING.weeks,
              avg: vsTraining.avgPerKm,
              max: vsTraining.maxPerKm,
              runs: vsTraining.runs,
            })}
          </AppText>
        ) : null}
        {vsTraining ? (
          <TextLink
            label={t("races.course.hillyRuns")}
            underline
            onPress={() => router.push({ pathname: "/(tabs)/dziennik", params: { [HILLY_URL_PARAM]: HILLY_URL_VALUE } })}
          />
        ) : null}
        <Button label={pacing.course ? t("races.course.replace") : t("races.course.upload")} variant="secondary" onPress={pickCourse} />
        {pacing.course ? (
          <Button
            label={t("races.course.remove")}
            variant="danger"
            onPress={async () => {
              await races.setDetails(race.id, { course: undefined, elevationGainM: undefined, elevationLossM: undefined });
              reload();
            }}
          />
        ) : null}
        {courseError ? (
          <Notice>
            <AppText>{courseError}</AppText>
          </Notice>
        ) : null}
      </Card>

      {s.pacing ? (
        <Card>
          <AppText variant="title">{t("races.strategy.title")}</AppText>
          <AppText>{t("races.pacing.target", { time: formatDuration(s.pacing.targetS), pace: formatPace(s.pacing.paceSecPerKm) })}</AppText>
          <AppText>{t("races.pacing.firstKm", { pace: formatPace(s.pacing.firstKmLimit) })}</AppText>
          {s.pacing.hrLimit ? <AppText>{t("races.pacing.hr", { km: s.pacing.hrLimit.untilKm, bpm: s.pacing.hrLimit.bpm })}</AppText> : null}
          <AppText tone="muted">{s.pacing.byEffort ? t("races.strategy.byEffort") : t("races.strategy.flat")}</AppText>
          {s.pacing.rows.map((r) => (
            <Row key={r.marker} wrap={false}>
              <AppText variant="number" style={{ minWidth: 44 }}>
                {formatKm(r.marker)}
              </AppText>
              <AppText variant="number" style={{ minWidth: 56 }}>
                {formatPace(r.paceSecPerKm)}
              </AppText>
              <AppText variant="number" style={{ minWidth: 72 }}>
                {formatDuration(r.cumulativeS)}
              </AppText>
              {r.cue ? (
                <AppText variant="caption" tone="muted" style={{ flexShrink: 1 }}>
                  {r.cue === "effort" ? t("races.strategy.cueEffort") : t("races.strategy.cueDownhill")}
                </AppText>
              ) : null}
            </Row>
          ))}
        </Card>
      ) : null}

      <Card>
        <AppText variant="title">{t("races.fuel.title")}</AppText>
        {target?.cls === "none" ? <AppText tone="muted">{t("races.fuel.none")}</AppText> : null}
        <Field
          label={t("races.fuel.weight")}
          hint={hub.latestWeightKg && !fuel?.weightKg ? t("races.fuel.weightFromWellness", { kg: formatKm(hub.latestWeightKg) }) : t("races.fuel.weightHint")}
          numeric
          keyboardType="decimal-pad"
          value={weight ?? (fuel?.weightKg ? formatKm(fuel.weightKg) : "")}
          onChangeText={(v) => {
            setWeight(v);
            const n = num(v);
            if (v.trim() === "") void saveFuel({ weightKg: undefined });
            else if (n !== null && n >= 30 && n <= 200) void saveFuel({ weightKg: n });
          }}
        />
        <Field
          label={t("races.fuel.coffee")}
          hint={t("races.fuel.coffeeHint")}
          numeric
          keyboardType="number-pad"
          value={coffee ?? (fuel?.coffeeMg ? String(fuel.coffeeMg) : "")}
          onChangeText={(v) => {
            setCoffee(v);
            const n = num(v);
            if (v.trim() === "") void saveFuel({ coffeeMg: undefined });
            else if (n !== null && n <= 600) void saveFuel({ coffeeMg: Math.round(n) });
          }}
        />
        {target?.range ? (
          <>
            <Field
              label={t("races.fuel.carbs")}
              hint={t("races.fuel.carbsHint", target.range)}
              numeric
              keyboardType="number-pad"
              placeholder={String(target.suggestedG)}
              value={carbs ?? (fuel?.carbsPerHourG !== undefined ? String(fuel.carbsPerHourG) : "")}
              onChangeText={(v) => {
                setCarbs(v);
                const n = num(v);
                if (v.trim() === "") void saveFuel({ carbsPerHourG: undefined });
                else if (n !== null && n <= 120) void saveFuel({ carbsPerHourG: Math.round(n) });
              }}
            />
            <AppText variant="caption">{t("races.fuel.products")}</AppText>
            {hub.products.map((p) => (
              <Checkbox
                key={p.id}
                label={`${productLabel(p)} · ${p.carbsG} g`}
                checked={selected.has(p.id)}
                onChange={(on) => void saveFuel({ productIds: hub.products.map((x) => x.id).filter((x) => (x === p.id ? on : selected.has(x))) })}
              />
            ))}
            {hub.products.some((p) => p.caffeineMg > 0 && selected.has(p.id)) ? (
              <Checkbox label={t("races.fuel.caffeine")} checked={fuel?.caffeine ?? false} onChange={(v) => void saveFuel({ caffeine: v })} />
            ) : null}
          </>
        ) : null}
        {s.fuel && s.fuel.cls !== "none" ? (
          <View style={{ gap: space.xs }}>
            <AppText variant="label">
              {t("races.fuel.planned")}: {t("races.fuel.perHour", { g: Math.round(s.fuel.plannedPerHourG) })} · {t("races.fuel.totalCarbs", { g: s.fuel.totalCarbsG })}
            </AppText>
            {s.fuel.fluidsMl ? <AppText>{`${t("races.fuel.fluids")}: ${t("races.fuel.fluidsValue", s.fuel.fluidsMl)}`}</AppText> : null}
            {s.fuel.sodiumMg ? <AppText>{`${t("races.fuel.sodium")}: ${t("races.fuel.sodiumValue", { ...s.fuel.sodiumMg, planned: s.fuel.plannedSodiumMg })}`}</AppText> : null}
            <AppText>
              {`${t("races.fuel.caffeineTotal")}: `}
              {s.fuel.caffeine.rangeMg
                ? t("races.fuel.caffeineValue", { total: s.fuel.caffeine.totalMg, before: s.fuel.caffeine.beforeMg, during: s.fuel.caffeine.duringMg, ...s.fuel.caffeine.rangeMg })
                : t("races.fuel.caffeineValueNoWeight", { total: s.fuel.caffeine.totalMg, before: s.fuel.caffeine.beforeMg, during: s.fuel.caffeine.duringMg, limit: Math.round(s.fuel.caffeine.limitMg) })}
            </AppText>
            {s.fuel.intakes.length === 0 && !s.fuel.warnings.includes("onlyCaffeinated") ? <AppText tone="muted">{t("races.fuel.empty")}</AppText> : null}
            {s.fuel.intakes.map((x, i) => (
              <View key={i} style={{ gap: 2 }}>
                <Row wrap={false}>
                  <AppText variant="number" style={{ minWidth: 52 }}>
                    {formatKm(x.km)} km
                  </AppText>
                  <AppText variant="number" style={{ minWidth: 56 }}>
                    {formatDuration(x.minute * 60)}
                  </AppText>
                  <AppText style={{ flexShrink: 1 }}>
                    {productLabel(byId.get(x.productId))} · {x.carbsG} g
                  </AppText>
                </Row>
                {x.aidStationKm !== null || x.movedFromSteep ? (
                  <AppText variant="caption" tone="muted">
                    {[x.aidStationKm !== null ? t("races.fuel.atAid", { km: formatKm(x.aidStationKm) }) : null, x.movedFromSteep ? t("races.fuel.moved") : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </AppText>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
        {s.fuel && s.fuel.warnings.length > 0 ? (
          <Notice>
            {s.fuel.warnings.map((w) => (
              <AppText key={w}>{t(`races.fuel.warning.${w}`)}</AppText>
            ))}
          </Notice>
        ) : null}
        <AppText variant="caption" tone="muted">
          {t("races.fuel.caffeineDisclaimer")} {t("races.fuel.disclaimer")}
        </AppText>
        <AppText variant="label">{t("races.fuel.own.title")}</AppText>
        <Field label={t("races.fuel.own.name")} value={own.name} onChangeText={(v) => setOwn((o) => ({ ...o, name: v }))} />
        <Field label={t("races.fuel.own.carbs")} numeric keyboardType="decimal-pad" value={own.carbs} onChangeText={(v) => setOwn((o) => ({ ...o, carbs: v }))} />
        <Field label={t("races.fuel.own.caffeine")} numeric keyboardType="number-pad" value={own.caffeine} onChangeText={(v) => setOwn((o) => ({ ...o, caffeine: v }))} />
        {ownError ? <ErrorText variant="body">{t("races.fuel.own.error")}</ErrorText> : null}
        {ownSaveFailed ? <ErrorText variant="body">{t("common.saveError")}</ErrorText> : null}
        <Button label={t("races.fuel.own.save")} variant="secondary" onPress={addOwn} disabled={ownSaving} />
      </Card>

      <Card>
        <AppText variant="title">{t("races.day.title")}</AppText>
        {s.day ? (
          s.day.map((item) => (
            <Row key={`${item.kind}-${item.offsetMin}`} wrap={false}>
              <AppText variant="number" style={{ minWidth: 56 }}>
                {item.time}
              </AppText>
              <AppText style={{ flexShrink: 1 }} variant={item.kind === "start" ? "label" : "body"}>
                {dayItemText(item)}
                {item.dayOffset < 0 ? ` (${t("races.day.dayBefore")})` : ""}
              </AppText>
            </Row>
          ))
        ) : (
          <AppText tone="muted">{t("races.day.needTime")}</AppText>
        )}
      </Card>

      <Card>
        <AppText variant="title">{t("races.hub.block.title")}</AppText>
        {block ? (
          <>
            <AppText variant="number">{tp("races.hub.block.summary", block.days, { weeks: block.weeks, km: formatKm(block.plannedKm) })}</AppText>
            {block.pastDays > 0 ? (
              <AppText tone="muted">{tp("races.hub.block.done", block.pastDays, { done: block.doneDays, km: formatKm(block.executedKm) })}</AppText>
            ) : null}
          </>
        ) : (
          <AppText tone="muted">{t("races.hub.block.none")}</AppText>
        )}
      </Card>

      {hub.shoes !== null ? (
        <Card>
          <AppText variant="title">{t("races.hub.shoes.title")}</AppText>
          {hub.shoes.filter((x) => x.status === "active").length === 0 ? <AppText tone="muted">{t("races.hub.shoes.empty")}</AppText> : null}
          {hub.shoes
            .filter((x) => x.status === "active" || x.id === pacing.shoeId)
            .map((shoe) => (
              <Checkbox
                key={shoe.id}
                label={`${shoeName(shoe)} · ${t("races.hub.shoes.km", { km: formatKm(shoe.summary.distanceM / 1000, 0) })}`}
                checked={pacing.shoeId === shoe.id}
                onChange={async (on) => {
                  await races.setDetails(race.id, { shoeId: on ? shoe.id : undefined });
                  reload();
                }}
              />
            ))}
        </Card>
      ) : null}

      <Card>
        <AppText variant="title">{hub.lessons.length > 0 ? t("races.hub.lessons.title") : t("races.hub.lessons.rules")}</AppText>
        {hub.lessons.slice(0, 5).map((l) => (
          <AppText key={l.raceId}>
            <AppText variant="label">{l.name}: </AppText>
            {l.text}
          </AppText>
        ))}
        {[1, 2, 3, 4].map((n) => (
          <AppText key={n}>• {t(`races.hub.lessons.rule${n}` as MessageKey)}</AppText>
        ))}
      </Card>
    </Screen>
  );
}
