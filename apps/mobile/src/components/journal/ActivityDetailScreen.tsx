import { Stack, useRouter } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { chartSeries, DECOUPLING_OK_PCT, detectIntervals, hrDrift, splits } from "@wydolni/core/activity-analysis";
import { isRunLike } from "@wydolni/core/activity-model";
import { bestEfforts, type BestEffortKey } from "@wydolni/core/best-efforts";
import { canExportGpx } from "@wydolni/core/activity-gpx-export";
import { getUnit } from "@wydolni/core/catalog";
import { attempt as tryAsync } from "@wydolni/data/attempt";
import { loadActivityDetail, type ActivityDetailData } from "@wydolni/data/activities";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";
import { ElevationProfile } from "@/components/ui/ElevationProfile";
import { PaceRhythm } from "@/components/ui/PaceRhythm";
import { Screen } from "@/components/ui/Screen";
import { Stat as UiStat } from "@/components/ui/Stat";
import { useAppTheme } from "@/theme";
import { activityTitle, durationText, formatDecimal, formatDuration, formatKm, formatPace, kmText, longDate, rate, sportLabel } from "./format";
import { EfficiencyLineCard } from "./EfficiencyLineCard";
import { BestEffortsCard } from "./BestEffortsCard";
import { CoachThread } from "@/components/coach/CoachThread";
import { CompareRunCard } from "./CompareRunCard";
import { FitnessUpdateCard } from "./FitnessUpdateCard";
import { HrBandsCard } from "./HrBandsCard";
import { LastMealLine } from "./LastMealLine";
import { RaceReviewCard } from "./RaceReviewCard";
import { SmallWinCard } from "./SmallWinCard";
import { TrimCard } from "./TrimCard";
import { shareActivityGpx } from "./exportGpx";
import { ShoePicker } from "./ShoePicker";
import { RpePicker } from "./RpePicker";
import { useToast } from "@/components/ui/Toast";
import { notifyJournalChanged, useActivitiesRepo, useJournalShoes } from "./useJournal";
import { useClimbHint } from "./useClimbHint";


const EFFORT_LABEL: Record<BestEffortKey, MessageKey> = {
  "5k": "journal.efforts.k5",
  "10k": "journal.efforts.k10",
  "20min": "journal.efforts.min20",
  "30min": "journal.efforts.min30",
};

function Stat({ label, value, suffix, hint }: { label: string; value: string | null; suffix?: string; hint?: string }) {
  if (value === null) return null;
  return (
    <View style={{ width: "50%", paddingVertical: space.xs }}>
      <UiStat label={label} value={value} unit={suffix} hint={hint} />
    </View>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card>
      <View style={{ gap: space.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {note ? (
          <AppText variant="caption" tone="muted">
            {note}
          </AppText>
        ) : null}
      </View>
      {children}
    </Card>
  );
}

/** Prosta tabela: pierwsza kolumna do lewej, reszta do prawej, wiersze w zebrę. */
function Table({ head, rows, flex }: { head: string[]; rows: (string | null)[][]; flex?: number[] }) {
  const { c } = useAppTheme();
  const cell = (text: string | null, i: number, header = false) => (
    <AppText
      key={i}
      variant={header ? "caption" : "number"}
      tone={header ? "muted" : "ink"}
      style={{ flex: flex?.[i] ?? 1, textAlign: i ? "right" : "left" }}
      numberOfLines={header ? undefined : 1}
      adjustsFontSizeToFit={!header}
    >
      {text ?? "–"}
    </AppText>
  );
  return (
    <View>
      <View style={{ flexDirection: "row", paddingVertical: space.xs, borderBottomWidth: borderWidth.hairline, borderBottomColor: c.line }}>
        {head.map((h, i) => cell(h, i, true))}
      </View>
      {rows.map((r, k) => (
        <View key={k} style={{ flexDirection: "row", paddingVertical: space.sm, paddingHorizontal: space.xs, backgroundColor: k % 2 ? c.zebra : "transparent" }}>
          {r.map((v, i) => cell(v, i))}
        </View>
      ))}
    </View>
  );
}

function signed(v: number | null): string | null {
  if (v === null) return null;
  const r = Math.round(v);
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : "0";
}

const num = (v: number | null) => (v === null ? null : formatDecimal(v, 0));

export function ActivityDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const repo = useActivitiesRepo();
  const [data, setData] = useState<ActivityDetailData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [unit, setUnit] = useState("");
  const [unitError, setUnitError] = useState<string | undefined>();
  const [saved, setSaved] = useState<string | null>(null);
  const [shoeError, setShoeError] = useState<string | null>(null);
  const [rpeError, setRpeError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [gpxMessage, setGpxMessage] = useState<string | null>(null);
  const { shoes } = useJournalShoes(repo);
  const toast = useToast();

  useEffect(() => {
    let alive = true;
    void loadActivityDetail(repo, id).then((loaded) => {
      if (!alive) return;
      setFailed(loaded === null);
      setData(loaded);
      setUnit(loaded?.activity?.catalog_unit_code ?? "");
    });
    return () => {
      alive = false;
    };
  }, [repo, id, attempt]);

  const climbHint = useClimbHint(repo, data?.activity ?? null);
  const samples = data?.stream?.samples;
  const watchLaps = data?.stream?.laps;
  const analysis = useMemo(() => {
    if (!samples?.length) return null;
    return { splits: splits(samples), intervals: detectIntervals(samples, { laps: watchLaps }), drift: hrDrift(samples) };
  }, [samples, watchLaps]);

  // Brand motif from the user's own recording: pace per full km (the same rule as the web activity screen).
  const rhythmPaces = analysis ? analysis.splits.filter((x) => !x.partial).map((x) => x.paceSPerKm) : [];

  // Altitude samples of the same recording (the web screen draws the same motif); null when the file has none.
  // Strava data never enters our own analyses (same rule as the web card).
  // Fastest 5 and 10 km per kilometre make sense for a run only: a ride would show "2:28/km" as its best effort.
  const withEfforts = data?.activity != null && data.activity.source !== "strava" && isRunLike(data.activity.sport);
  const efforts = useMemo(() => (withEfforts && samples?.length ? bestEfforts(samples) : []), [withEfforts, samples]);
  const eleSamples = useMemo(() => (samples?.length ? chartSeries(samples, { windowS: 45 }).flatMap((p) => (p.ele === null ? [] : [p.ele])) : []), [samples]);
  const eleRange = eleSamples.length >= 2 ? { min: Math.round(Math.min(...eleSamples)), max: Math.round(Math.max(...eleSamples)) } : null;

  if (failed) {
    return (
      <Screen>
        <ErrorText variant="body">{t("common.loadError")}</ErrorText>
        <AppText tone="muted">{t("common.loadErrorHint")}</AppText>
        <Button
          label={t("common.retry")}
          onPress={() => {
            setFailed(false);
            setData(null);
            setAttempt((n) => n + 1);
          }}
        />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <LoadingState label={t("journal.loading")} />
      </Screen>
    );
  }
  const a = data.activity;
  if (!a) {
    return (
      <Screen>
        <Card>
          <EmptyState icon="journal" text={t("journal.detail.notFound")} />
        </Card>
      </Screen>
    );
  }

  async function saveUnit() {
    const code = unit.trim().toUpperCase();
    if (code && !getUnit(code)) {
      setUnitError(t("journal.manual.errors.unit"));
      return;
    }
    setUnitError(undefined);
    const updated = await repo.update(a!.id, { catalog_unit_code: code || null });
    setData((d) => (d ? { ...d, activity: updated } : d));
    setSaved(t("journal.detail.unitSaved"));
  }

  async function saveShoe(shoeId: string | null) {
    const result = await tryAsync(() => repo.update(a!.id, { shoe_id: shoeId }));
    if (!result.ok) {
      // The stored activity is unchanged, so the picker (bound to it) keeps showing the stored pair.
      setSaved(null);
      setShoeError(t("journal.shoe.saveError"));
      return;
    }
    setShoeError(null);
    setData((d) => (d ? { ...d, activity: result.value } : d));
    setSaved(t("journal.shoe.saved"));
  }

  async function saveRpe(rpe: number | null) {
    const result = await tryAsync(() => repo.update(a!.id, { rpe }));
    if (!result.ok) {
      // The stored activity is unchanged, so the picker (bound to it) keeps showing the stored value; tapping again retries.
      setSaved(null);
      setRpeError(t("common.saveError"));
      return;
    }
    setRpeError(null);
    setData((d) => (d ? { ...d, activity: result.value } : d));
    setSaved(rpe === null ? null : t("journal.rpe.saved", { value: rpe }));
    notifyJournalChanged();
  }

  async function exportGpx() {
    if (!a || !samples) return;
    setGpxMessage(null);
    const result = await shareActivityGpx({ title: a.title, sport: a.sport, startedAt: a.started_at, samples }, a.local_date);
    if (result.kind === "error") setGpxMessage(t("journal.detail.exportGpxError"));
    else if (result.kind === "unavailable") setGpxMessage(t("journal.detail.exportGpxUnavailable"));
  }

  /** Usuwa od razu i pokazuje toast z „Cofnij” (przywraca trening ze strumieniem); bez okna potwierdzenia. */
  function deleteActivity() {
    if (!a) return;
    const removed = { activity: a, stream: data?.stream ?? null };
    setDeleteError(null);
    void tryAsync(() => repo.remove(removed.activity.id)).then((result) => {
      if (!result.ok) {
        setDeleteError(t("journal.detail.deleteError"));
        return;
      }
      toast.show({
        message: t("journal.detail.deleted"),
        undoLabel: t("common.undo"),
        onUndo: () =>
          void tryAsync(() => repo.restore(removed.activity, removed.stream)).then((restored) => {
            if (restored.ok) notifyJournalChanged();
            else toast.show({ message: t("journal.detail.restoreError") });
          }),
      });
      router.back();
    });
  }

  const intervals = analysis?.intervals ?? null;
  const drift = analysis?.drift ?? null;
  const drops = intervals?.rests.map((r) => r.hrDrop).filter((v): v is number => v !== null) ?? [];
  const avgDrop = drops.length ? drops.reduce((x, y) => x + y, 0) / drops.length : null;
  const unitInfo = a.catalog_unit_code ? getUnit(a.catalog_unit_code) : undefined;

  const speed = rate(a);
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: activityTitle(a) }} />
      <AppText tone="muted">
        {longDate(a.local_date, a.started_at)} · {sportLabel(a.sport)} · {t(`journal.source.${a.source}` as MessageKey)}
      </AppText>

      <Section title={t("journal.detail.summary")}>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          <Stat label={t("journal.stat.distance")} value={kmText(a.distance_m)} suffix={t("journal.unitSuffix.km")} />
          <Stat label={t("journal.stat.duration")} value={durationText(a.duration_s)} />
          <Stat label={speed?.label ?? t("journal.stat.pace")} value={speed?.value ?? null} suffix={speed?.unit} />
          <Stat label={t("journal.stat.avgHr")} value={num(a.avg_hr)} suffix={t("journal.unitSuffix.bpm")} />
          <Stat label={t("journal.stat.maxHr")} value={num(a.max_hr)} suffix={t("journal.unitSuffix.bpm")} />
          <Stat label={t("journal.stat.elevation")} value={num(a.elevation_gain_m)} suffix={t("journal.unitSuffix.meter")} hint={climbHint} />
          <Stat label={t("journal.stat.cadence")} value={num(a.avg_cadence)} suffix={t("journal.unitSuffix.spm")} />
          <Stat label={t("journal.stat.power")} value={num(a.avg_power)} suffix={t("journal.unitSuffix.watt")} />
        </View>
        <LastMealLine activity={a} />
      </Section>

      <CoachThread activityId={a.id} />

      {rhythmPaces.length >= 3 ? (
        <View style={{ gap: space.xs }}>
          <PaceRhythm paces={rhythmPaces} label={t("journal.detail.rhythmLabel")} />
          <AppText variant="caption" tone="muted">
            {t("journal.detail.rhythmCaption")}
          </AppText>
        </View>
      ) : null}

      {eleRange ? (
        <View style={{ gap: space.xs }}>
          <ElevationProfile samples={eleSamples} label={t("journal.detail.profileLabel")} />
          <AppText variant="caption" tone="muted">
            {t("journal.detail.profileCaption", { min: eleRange.min, max: eleRange.max })}
          </AppText>
        </View>
      ) : null}

      {analysis && analysis.splits.length > 1 ? (
        <Section title={t("journal.detail.splits")} note={t("journal.detail.splitsNote")}>
          <Table
            head={[t("journal.detail.km"), t("journal.detail.pace"), t("journal.detail.hr"), t("journal.detail.elevation")]}
            flex={[2, 1, 1, 1]}
            rows={analysis.splits.map((s) => [
              s.partial ? t("journal.detail.partial", { m: Math.round(s.distanceM), time: formatDuration(s.durationS) }) : String(s.index),
              formatPace(s.paceSPerKm),
              s.avgHr === null ? null : String(Math.round(s.avgHr)),
              signed(s.elevationDeltaM),
            ])}
          />
        </Section>
      ) : null}

      <CompareRunCard repo={repo} activity={a} samples={samples} />

      <RaceReviewCard activityId={a.id} source={a.source} splits={analysis?.splits} />

      <HrBandsCard source={a.source} samples={samples} />

      {withEfforts ? (
        <Section title={t("journal.efforts.title")} note={t("journal.efforts.note")}>
          {efforts.length === 0 ? (
            <AppText tone="muted">{t("journal.efforts.empty")}</AppText>
          ) : (
            <>
              <Table
                head={[t("journal.efforts.window"), t("journal.efforts.result"), t("journal.efforts.pace")]}
                flex={[1, 1, 1]}
                rows={efforts.map((e) => [
                  t(EFFORT_LABEL[e.key]),
                  (e.key === "5k" || e.key === "10k" ? formatDuration(e.durationS) : `${formatKm(e.distanceM)} km`) + (e.confidence === "low" ? "*" : ""),
                  formatPace(e.paceSPerKm),
                ])}
              />
              {efforts.some((e) => e.confidence === "low") ? (
                <AppText variant="caption" tone="muted">
                  {t("journal.efforts.steep")}
                </AppText>
              ) : null}
            </>
          )}
        </Section>
      ) : null}

      {intervals ? (
        <Section title={t(intervals.source === "laps" ? "journal.detail.intervalsWatch" : "journal.detail.intervals")} note={t(intervals.source === "laps" ? "journal.detail.intervalsWatchNote" : "journal.detail.intervalsNote")}>
          <Table
            head={[t("journal.detail.rep"), t("journal.detail.distance"), t("journal.detail.pace"), t("journal.detail.hr"), t("journal.detail.rest")]}
            flex={[0.6, 1, 1, 1, 1.2]}
            rows={intervals.reps.map((rep, i) => {
              const rest = intervals.rests[i];
              return [
                String(rep.index),
                rep.distanceM > 0 ? `${Math.round(rep.distanceM)} m` : formatDuration(rep.durationS),
                rep.paceSPerKm > 0 ? formatPace(rep.paceSPerKm) : null,
                rep.avgHr === null ? null : String(Math.round(rep.avgHr)),
                rest && rest.durationS > 0 ? `${formatDuration(rest.durationS)}${Math.round(rest.hrDrop ?? 0) > 0 ? ` −${Math.round(rest.hrDrop!)}` : ""}` : "",
              ];
            })}
          />
          {intervals.spread.avgPaceSPerKm > 0 ? (
            <AppText>
              {t("journal.detail.spread", {
                fast: formatPace(intervals.spread.fastestPaceSPerKm),
                slow: formatPace(intervals.spread.slowestPaceSPerKm),
                range: Math.round(intervals.spread.rangeSPerKm),
              })}
            </AppText>
          ) : null}
          {avgDrop !== null && Math.round(avgDrop) > 0 ? <AppText>{t("journal.detail.recovery", { bpm: Math.round(avgDrop) })}</AppText> : null}
        </Section>
      ) : null}

      {drift && drift.steady && !intervals ? (
        <Section title={t("journal.detail.drift")} note={t("journal.detail.driftNote")}>
          <AppText>
            {t("journal.detail.driftValue", {
              first: Math.round(drift.first.avgHr),
              second: Math.round(drift.second.avgHr),
              paceFirst: formatPace(drift.first.paceSPerKm),
              paceSecond: formatPace(drift.second.paceSPerKm),
            })}
          </AppText>
          <AppText variant="label">{t("journal.detail.driftDecoupling", { pct: formatDecimal(drift.decouplingPct, 1) })}</AppText>
          <AppText tone="muted">{drift.decouplingPct < DECOUPLING_OK_PCT ? t("journal.detail.driftOk") : t("journal.detail.driftHigh")}</AppText>
        </Section>
      ) : null}

      <Card>
        <Field
          label={t("journal.manual.unitCode")}
          hint={unitInfo ? `${unitInfo.code} — ${unitInfo.name}` : t("journal.manual.unitCodeHint")}
          autoCapitalize="characters"
          value={unit}
          onChangeText={setUnit}
          error={unitError}
        />
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.md }}>
          <Button label={t("journal.detail.unitSave")} variant="secondary" onPress={() => void saveUnit()} />
          {saved ? (
            <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
              {saved}
            </AppText>
          ) : null}
        </View>
        {shoes ? <ShoePicker shoes={shoes} value={a.shoe_id} onChange={(id) => void saveShoe(id)} /> : null}
        {shoeError ? <ErrorText variant="caption">{shoeError}</ErrorText> : null}
        <RpePicker value={a.rpe} onChange={(v) => void saveRpe(v)} />
        {rpeError ? <ErrorText variant="caption">{rpeError}</ErrorText> : null}
        {a.notes ? <AppText tone="muted">{a.notes}</AppText> : null}
        {a.source !== "strava" && canExportGpx(samples) ? (
          <View style={{ gap: space.xs }}>
            <Button label={t("journal.detail.exportGpxShare")} variant="secondary" onPress={() => void exportGpx()} />
            {gpxMessage ? <ErrorText variant="caption">{gpxMessage}</ErrorText> : null}
          </View>
        ) : null}
      </Card>

      <SmallWinCard repo={repo} activityId={a.id} />

      <EfficiencyLineCard repo={repo} activity={a} />

      <FitnessUpdateCard activityId={a.id} source={a.source} sport={a.sport} rpe={a.rpe} localDate={a.local_date} samples={samples} />

      <BestEffortsCard source={a.source} sport={a.sport} samples={samples} />

      <TrimCard title={a.title} sport={a.sport} startedAt={a.started_at} localDate={a.local_date} source={a.source} samples={samples} />

      {data.stream?.privacy_zone_pending ? (
        <AppText variant="caption" tone="muted">
          {t("journal.detail.privacy")}
        </AppText>
      ) : null}

      {deleteError ? <ErrorText variant="body">{deleteError}</ErrorText> : null}
      <Button label={t("journal.detail.delete")} variant="danger" onPress={deleteActivity} />
    </Screen>
  );
}
