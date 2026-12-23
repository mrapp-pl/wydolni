"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { compareReps } from "@wydolni/core/rep-plan";
import { chartSeries, DECOUPLING_OK_PCT, detectIntervals, hrDrift, splits } from "@wydolni/core/activity-analysis";
import { activityToGpx, canExportGpx } from "@wydolni/core/activity-gpx-export";
import { isRunLike } from "@wydolni/core/activity-model";
import type { ActivityRow, ActivityStreamRow } from "@wydolni/data/activities";
import type { KeyValueStore } from "@wydolni/data";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { DangerPanel } from "@/components/ui/DangerPanel";
import { useSave } from "@/components/ui/useSave";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { HubHeader } from "@/components/ui/HubHeader";
import { Icon } from "@/components/ui/Icon";
import { elevationShape, ElevationProfile } from "@/components/ui/ElevationProfile";
import { Metric, MetricList } from "@/components/ui/Metric";
import { PaceRhythm } from "@/components/ui/PaceRhythm";
import { H1_CLASS } from "@/components/ui/layout";
import { downloadBlob, safeFileName } from "@/lib/download";
import { createProfileRepo } from "@wydolni/data/profile";
import { rememberMatchDismissed, repSentences, usePlannedReps, usePlanSession } from "./plan-session";
import { PlanSessionLine } from "./PlanSessionLine";
import { rememberRemoved } from "./removed-activity";
import { HrZonesCard } from "./HrZonesCard";
import { StepTestCard } from "./StepTestCard";
import { EfficiencyLineCard } from "./EfficiencyLineCard";
import { useAccount } from "@/lib/account";
import { getStore } from "@/lib/data";
import { FitnessUpdateCard } from "./FitnessUpdateCard";
import { RaceReviewCard } from "./RaceReviewCard";
import { RpePicker } from "./RpePicker";
import { RecordShareCard } from "./RecordShareCard";
import { SmallWinCard } from "./SmallWinCard";
import { BestEffortsCard } from "./BestEffortsCard";
import { CompareCard } from "./CompareCard";
import { TrimCard } from "./TrimCard";
import { ActivityChart } from "./ActivityChart";
import { CatalogUnitOptions, SelectField, ShoeSelect, TextAreaField } from "./controls";
import {
  activityTitle,
  durationText,
  formatDecimal,
  formatDuration,
  formatKm,
  formatPace,
  kmText,
  longDate,
  rate,
  sportLabel,
} from "./format";
import { Loading } from "@/components/plan/ui";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { useActivitiesRepo, useJournalShoes } from "./useJournal";
import { useClimbHint } from "./useClimbHint";
import { ActivityComments } from "./ActivityComments";
import { LastMealLine } from "./LastMealLine";

type Loaded = { activity: ActivityRow | null; stream: ActivityStreamRow | null };

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle size="lg" note={note}>{title}</SectionTitle>
      {children}
    </Card>
  );
}

/** Zmiana wysokości ze znakiem: „+7”, „−5”, „0”. */
function signed(v: number | null): string | null {
  if (v === null) return null;
  const r = Math.round(v);
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : "0";
}

const num = (v: number | null, digits = 0) => (v === null ? null : formatDecimal(v, digits));

function Table({ label, head, rows }: { label: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <ScrollRegion label={label} className="-mx-4 px-4 sm:mx-0 sm:px-0">
      <table className="w-full font-numeric text-md">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr className="border-b border-line text-left text-sm text-muted">
            {head.map((h, i) => (
              <th key={h} scope="col" className={["py-2 font-medium", i ? "pl-3 text-right" : ""].join(" ")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r} className="even:bg-zebra">
              {cells.map((cell, i) => (
                <td key={i} className={["py-2 whitespace-nowrap text-ink", i ? "pl-3 text-right" : "pl-1"].join(" ")}>
                  {cell ?? "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

/**
 * Podgląd trenera: aktywność podopiecznego z jego magazynu (tylko odczyt, `athleteStore`). Analizy te same,
 * bez edycji, usuwania, eksportu i kart, które zapisują albo czytają dane spoza zaproszenia (profil, starty).
 */
export interface CoachActivityView {
  athleteId: string;
  store: KeyValueStore;
  backHref: string;
  /** Imię podopiecznego do podpisów w rozmowie (pusty tekst = „Podopieczny”). */
  athleteName: string;
}

export function ActivityDetail({ id, coach }: { id: string; coach?: CoachActivityView }) {
  const router = useRouter();
  const repo = useActivitiesRepo(coach?.store);
  const account = useAccount().status;
  // Until the session is read, the fuller warning is the safe one.
  const onAccount = account === "signedIn" || account === "loading";
  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const save = useSave();
  const del = useSave();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { shoes } = useJournalShoes(repo, 0, Boolean(coach));
  const coachStore = coach?.store;
  const profileRepo = useMemo(() => createProfileRepo(coachStore ?? getStore()), [coachStore]);

  useEffect(() => {
    let alive = true;
    Promise.all([repo.get(id), repo.getStream(id)])
      .then(([activity, stream]) => {
        if (!alive) return;
        setLoadError(false);
        setData({ activity, stream });
        setNotes(activity?.notes ?? "");
      })
      .catch(() => {
        if (alive) setLoadError(true);
      });
    return () => {
      alive = false;
    };
  }, [repo, id, attempt]);

  const climbHint = useClimbHint(repo, data?.activity ?? null);
  const { links, plan, reload: reloadPlan } = usePlanSession(data?.activity ?? null, coachStore);
  const repPlan = usePlannedReps(plan?.session ?? null, data?.activity?.local_date ?? null, profileRepo);
  const samples = data?.stream?.samples;
  const watchLaps = data?.stream?.laps;
  const analysis = useMemo(() => {
    if (!samples?.length) return null;
    return {
      chart: chartSeries(samples, { windowS: 45 }),
      splits: splits(samples),
      intervals: detectIntervals(samples, { laps: watchLaps }),
      drift: hrDrift(samples),
    };
  }, [samples, watchLaps]);

  // Brand motifs from the user's own recording: pace per full km and the altitude line. Decorative strip with text captions.
  const rhythmPaces = analysis ? analysis.splits.filter((s) => !s.partial).map((s) => s.paceSPerKm) : [];
  const eleSamples = analysis ? analysis.chart.flatMap((p) => (p.ele === null ? [] : [p.ele])) : [];
  const profile = elevationShape(eleSamples);
  const motifs =
    rhythmPaces.length >= 3 || profile ? (
      <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
        {rhythmPaces.length >= 3 ? (
          <figure className="flex min-w-0 flex-col gap-1">
            <PaceRhythm paces={rhythmPaces} label={t("journal.detail.rhythmLabel")} />
            <figcaption className="text-sm text-muted">{t("journal.detail.rhythmCaption")}</figcaption>
          </figure>
        ) : null}
        {profile ? (
          <figure className="flex min-w-0 flex-col gap-1">
            <ElevationProfile samples={eleSamples} label={t("journal.detail.profileLabel")} />
            <figcaption className="text-sm text-muted">
              {t("journal.detail.profileCaption", { min: Math.round(profile.min), max: Math.round(profile.max) })}
            </figcaption>
          </figure>
        ) : null}
      </div>
    ) : null;

  const back = (
    <Link href={coach?.backHref ?? "/app/dziennik"} className="-my-2 flex min-h-10 pointer-coarse:min-h-11 w-fit items-center gap-1 text-sm font-medium text-muted hover:text-ink">
      <Icon name="arrowLeft" size={18} />
      {coach ? t("coachHub.detail.back") : t("journal.detail.back")}
    </Link>
  );

  if (!data) {
    return (
      <>
        {back}
        <Loading
          text={t("journal.loading")}
          error={loadError}
          onRetry={() => {
            setLoadError(false);
            setAttempt((n) => n + 1);
          }}
        />
      </>
    );
  }
  const a = data.activity;
  if (!a) {
    return (
      <>
        {back}
        <h1 className={H1_CLASS}>{t("journal.detail.notFoundTitle")}</h1>
        <Card>
          <EmptyState icon="journal" text={t("journal.detail.notFound")} />
        </Card>
      </>
    );
  }

  async function saveUnit(code: string) {
    setSaved(null);
    await save.run(async () => {
      const updated = await repo.update(a!.id, { catalog_unit_code: code || null });
      setData((d) => (d ? { ...d, activity: updated } : d));
      setSaved(t("journal.detail.unitSaved"));
    });
  }

  async function saveShoe(shoeId: string | null) {
    setSaved(null);
    await save.run(async () => {
      const updated = await repo.update(a!.id, { shoe_id: shoeId });
      setData((d) => (d ? { ...d, activity: updated } : d));
      setSaved(t("journal.shoe.saved"));
    });
  }

  async function saveRpe(rpe: number | null) {
    setSaved(null);
    await save.run(async () => {
      const updated = await repo.update(a!.id, { rpe });
      setData((d) => (d ? { ...d, activity: updated } : d));
      setSaved(rpe === null ? null : t("journal.rpe.saved", { value: rpe }));
    });
  }

  async function saveNotes() {
    setSaved(null);
    await save.run(async () => {
      const updated = await repo.update(a!.id, { notes: notes.trim() || null });
      setData((d) => (d ? { ...d, activity: updated } : d));
      setSaved(t("journal.manual.saved"));
    });
  }

  async function remove() {
    const snapshot = { activity: a!, stream: data?.stream ?? null };
    const removed = await del.run(async () => {
      await repo.remove(snapshot.activity.id);
      // The workout is gone either way; a plan that could not be written keeps its tick.
      await links.release([snapshot.activity]).catch(() => undefined);
    });
    if (removed) {
      rememberRemoved(snapshot.activity, snapshot.stream);
      router.push("/app/dziennik");
    }
  }

  const speed = rate(a);
  const paceColumn = speed?.label ?? t("journal.detail.pace");
  const laps = watchLaps ?? [];
  const intervals = analysis?.intervals ?? null;
  const intervalsTitle = t(intervals?.source === "laps" ? "journal.detail.intervalsWatch" : "journal.detail.intervals");
  const repFacts = intervals && repPlan ? compareReps(repPlan, intervals) : null;
  const drift = analysis?.drift ?? null;
  const restDrops = intervals?.rests.map((r) => r.hrDrop).filter((v): v is number => v !== null) ?? [];
  const avgDrop = restDrops.length ? restDrops.reduce((x, y) => x + y, 0) / restDrops.length : null;

  return (
    <>
      {back}
      <HubHeader
        title={activityTitle(a)}
        lead={`${longDate(a.local_date, a.started_at)} · ${sportLabel(a.sport)} · ${t(`journal.source.${a.source}` as MessageKey)}`}
      />

      <PlanSessionLine
        activity={a}
        plan={plan}
        readOnly={Boolean(coach)}
        onLink={async (row) => {
          const updated = await links.change(a, row);
          setData((d) => (d ? { ...d, activity: updated } : d));
          reloadPlan();
        }}
        onDismiss={() => {
          rememberMatchDismissed(a.id);
          reloadPlan();
        }}
      />

      {coach ? null : (
        <>
          <SmallWinCard repo={repo} activityId={a.id} />
          <RecordShareCard repo={repo} activityId={a.id} />
          <FitnessUpdateCard activityId={a.id} source={a.source} sport={a.sport} rpe={a.rpe} localDate={a.local_date} samples={samples} profile={profileRepo} />
        </>
      )}

      <Section title={t("journal.detail.summary")}>
        <MetricList cols={4}>
          <Metric label={t("journal.stat.distance")} value={kmText(a.distance_m)} unit={t("journal.unitSuffix.km")} />
          <Metric label={t("journal.stat.duration")} value={durationText(a.duration_s)} />
          <Metric label={paceColumn} value={speed?.value ?? null} unit={speed?.unit} />
          <Metric label={t("journal.stat.avgHr")} value={num(a.avg_hr)} unit={t("journal.unitSuffix.bpm")} />
          <Metric label={t("journal.stat.maxHr")} value={num(a.max_hr)} unit={t("journal.unitSuffix.bpm")} />
          <Metric label={t("journal.stat.elevation")} value={num(a.elevation_gain_m)} unit={t("journal.unitSuffix.meter")} hint={climbHint} />
          <Metric label={t("journal.stat.cadence")} value={num(a.avg_cadence)} unit={t("journal.unitSuffix.spm")} />
          <Metric label={t("journal.stat.power")} value={num(a.avg_power)} unit={t("journal.unitSuffix.watt")} />
          {a.elapsed_s !== null && a.duration_s !== null && a.elapsed_s - a.duration_s >= 60 ? (
            <Metric label={t("journal.stat.elapsed")} value={durationText(a.elapsed_s)} />
          ) : null}
        </MetricList>
        {coach ? null : <LastMealLine activity={a} />}
        {motifs}
      </Section>

      {analysis ? (
        <Section title={t("journal.detail.chart")}>
          <ActivityChart points={analysis.chart} sport={a.sport} />
        </Section>
      ) : null}

      {analysis && analysis.splits.length > 1 ? (
        <Section title={t("journal.detail.splits")} note={t("journal.detail.splitsNote")}>
          <Table
            label={t("journal.detail.splits")}
            head={[t("journal.detail.km"), paceColumn, t("journal.detail.hr"), t("journal.detail.elevation")]}
            rows={analysis.splits.map((s) => [
              s.partial ? t("journal.detail.partial", { m: Math.round(s.distanceM), time: formatDuration(s.durationS) }) : String(s.index),
              rate({ sport: a.sport, duration_s: s.durationS, distance_m: s.distanceM })?.value ?? null,
              s.avgHr === null ? null : String(Math.round(s.avgHr)),
              signed(s.elevationDeltaM),
            ])}
          />
        </Section>
      ) : null}

      <HrZonesCard samples={samples} profile={profileRepo} />
      <StepTestCard repo={repo} activity={a} samples={samples} profile={profileRepo} />
      <EfficiencyLineCard repo={repo} activity={a} />
      <BestEffortsCard source={a.source} sport={a.sport} samples={samples} />
      <CompareCard repo={repo} activity={a} samplesPresent={Boolean(samples?.length)} />
      {coach ? null : <TrimCard title={a.title} sport={a.sport} startedAt={a.started_at} localDate={a.local_date} source={a.source} samples={samples} />}

      {!coach && analysis && analysis.splits.length > 1 ? (
        <RaceReviewCard activityId={a.id} source={a.source} splits={analysis.splits} />
      ) : null}

      {intervals ? (
        <Section title={intervalsTitle} note={t(intervals.source === "laps" ? "journal.detail.intervalsWatchNote" : "journal.detail.intervalsNote")}>
          <Table
            label={intervalsTitle}
            head={[t("journal.detail.rep"), t("journal.detail.distance"), t("journal.detail.split"), t("journal.detail.pace"), t("journal.detail.hr"), t("journal.detail.rest")]}
            rows={intervals.reps.map((rep, i) => {
              const rest = intervals.rests[i];
              const restTime = rest && rest.durationS > 0 ? formatDuration(rest.durationS) : null;
              const drop = Math.round(rest?.hrDrop ?? 0);
              return [
                String(rep.index),
                rep.distanceM > 0 ? `${Math.round(rep.distanceM)} m` : null,
                formatDuration(rep.durationS),
                rep.paceSPerKm > 0 ? formatPace(rep.paceSPerKm) : null,
                rep.avgHr === null ? null : `${Math.round(rep.avgHr)} / ${rep.maxHr}`,
                rest && restTime
                  ? // Without a usable distance (treadmill) we cannot tell a jog from standing still.
                    `${rep.distanceM > 0 ? t(rest.stationary ? "journal.detail.restStanding" : "journal.detail.restJog", { time: restTime }) : restTime}${
                      drop > 0 ? ` · ${t("journal.detail.hrDrop", { bpm: drop })}` : ""
                    }`
                  : "",
              ];
            })}
          />
          <div className="flex flex-col gap-1 text-md text-ink">
            {repFacts ? <p className="font-semibold">{repSentences(repFacts).join(" ")}</p> : null}
            {intervals.spread.avgPaceSPerKm > 0 ? (
              <p>
                <span className="font-semibold">{t("journal.detail.spreadTitle")}: </span>
                {t("journal.detail.spread", {
                  fast: formatPace(intervals.spread.fastestPaceSPerKm),
                  slow: formatPace(intervals.spread.slowestPaceSPerKm),
                  range: Math.round(intervals.spread.rangeSPerKm),
                })}{" "}
                {/* One sentence about the last repetition is enough. */}
                {repFacts?.fastest
                  ? null
                  : Math.round(intervals.spread.lastVsFirstSPerKm) < 0
                  ? t("journal.detail.lastVsFirstFaster", { s: -Math.round(intervals.spread.lastVsFirstSPerKm) })
                  : Math.round(intervals.spread.lastVsFirstSPerKm) > 0
                    ? t("journal.detail.lastVsFirstSlower", { s: Math.round(intervals.spread.lastVsFirstSPerKm) })
                    : t("journal.detail.lastVsFirstEqual")}
              </p>
            ) : null}
            {avgDrop !== null && Math.round(avgDrop) > 0 ? <p>{t("journal.detail.recovery", { bpm: Math.round(avgDrop) })}</p> : null}
          </div>
        </Section>
      ) : null}

      {drift && drift.steady && !intervals ? (
        <Section title={t("journal.detail.drift")} note={t("journal.detail.driftNote")}>
          <div className="flex flex-col gap-1 text-md text-ink">
            <p>
              {t("journal.detail.driftValue", {
                first: Math.round(drift.first.avgHr),
                second: Math.round(drift.second.avgHr),
                paceFirst: formatPace(drift.first.paceSPerKm),
                paceSecond: formatPace(drift.second.paceSPerKm),
              })}
            </p>
            <p className="font-semibold">{t("journal.detail.driftDecoupling", { pct: formatDecimal(drift.decouplingPct, 1) })}</p>
            <p className="text-muted">
              {drift.decouplingPct < DECOUPLING_OK_PCT ? t("journal.detail.driftOk") : t("journal.detail.driftHigh")}
            </p>
          </div>
        </Section>
      ) : null}

      {laps.length > 1 ? (
        <Section title={t("journal.detail.laps")} note={t("journal.detail.lapsNote")}>
          <Table
            label={t("journal.detail.laps")}
            head={[t("journal.detail.lap"), t("journal.detail.distance"), t("journal.detail.split"), paceColumn, t("journal.detail.hr")]}
            rows={laps.map((lap, i) => {
              const time = lap.timerS ?? lap.elapsedS;
              return [
                String(i + 1),
                lap.distanceM === null ? null : `${formatKm(lap.distanceM)} km`,
                formatDuration(time),
                rate({ sport: a.sport, duration_s: time, distance_m: lap.distanceM })?.value ?? null,
                lap.avgHr === null ? null : String(Math.round(lap.avgHr)),
              ];
            })}
          />
        </Section>
      ) : null}

      {coach ? (
        <Card className="flex flex-col gap-2">
          {a.rpe !== null ? <p className="text-md text-ink">{t("coachHub.detail.rpe", { value: a.rpe })}</p> : null}
          {a.notes ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-ink">{t("coachHub.detail.notes")}</p>
              <p className="whitespace-pre-line text-md text-ink">{a.notes}</p>
            </div>
          ) : null}
          <p className="text-sm text-muted">{t("coachHub.detail.readOnly")}</p>
        </Card>
      ) : (
      <Card className="flex flex-col gap-4">
        {/* Units and shoes are for training on foot; one already set on a ride stays visible so it can be removed. */}
        {isRunLike(a.sport) || a.catalog_unit_code ? (
          <SelectField
            label={t("journal.detail.unit")}
            value={a.catalog_unit_code ?? ""}
            onChange={(event) => void saveUnit(event.currentTarget.value)}
          >
            <CatalogUnitOptions />
          </SelectField>
        ) : null}
        {shoes && (isRunLike(a.sport) || a.shoe_id) ? <ShoeSelect shoes={shoes} value={a.shoe_id} onChange={(id) => void saveShoe(id)} /> : null}
        <RpePicker value={a.rpe} onChange={(v) => void saveRpe(v)} />
        <TextAreaField label={t("journal.detail.notes")} value={notes} onChange={(event) => setNotes(event.currentTarget.value)} maxLength={2000} />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => void saveNotes()} disabled={(a.notes ?? "") === notes.trim()}>
            {t("journal.detail.notesSave")}
          </Button>
          {a.source !== "strava" && canExportGpx(data.stream?.samples) ? (
            <Button
              variant="secondary"
              onClick={() =>
                downloadBlob(
                  new Blob([activityToGpx({ title: a.title, sport: a.sport, startedAt: a.started_at, samples: data.stream!.samples })], {
                    type: "application/gpx+xml;charset=utf-8",
                  }),
                  `${a.local_date}-${safeFileName(activityTitle(a), "trening")}.gpx`,
                )
              }
            >
              {t("journal.detail.exportGpx")}
            </Button>
          ) : null}
          {save.error ? (
            <p role="alert" className="text-sm text-bad">
              {t("common.saveError")}
            </p>
          ) : (
            <p className="text-sm text-muted" aria-live="polite">
              {saved}
            </p>
          )}
        </div>
      </Card>

      )}

      {a.source !== "strava" ? (
        <ActivityComments activityId={a.id} athleteId={coach?.athleteId ?? null} athleteName={coach?.athleteName ?? ""} />
      ) : null}

      {data.stream?.privacy_zone_pending ? <p className="text-sm text-muted">{t("journal.detail.privacy")}</p> : null}

      {coach ? null : (
      <div className="flex flex-col gap-3">
        {confirmDelete ? (
          <DangerPanel role="alertdialog" aria-labelledby="delete-q">
            <p id="delete-q" className="text-md text-ink">
              {t(onAccount ? "journal.detail.deleteConfirmAccount" : "journal.detail.deleteConfirm")}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="dangerSolid" onClick={() => void remove()}>
                {t("journal.detail.deleteYes")}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                {t("journal.detail.deleteNo")}
              </Button>
            </div>
            {del.error ? (
              <p role="alert" className="text-sm text-bad">
                {t("journal.detail.deleteError")}
              </p>
            ) : null}
          </DangerPanel>
        ) : (
          <Button variant="danger" className="self-start" onClick={() => setConfirmDelete(true)}>{t("journal.detail.delete")}</Button>
        )}
      </div>
      )}
    </>
  );
}
