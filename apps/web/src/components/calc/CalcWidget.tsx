"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ResultPeek } from "./ResultPeek";
import { InstallCard } from "@/components/pwa/InstallCard";
import { installTexts } from "@/components/pwa/install-texts";
import { ToolSpace } from "./ToolSpace";
import type { CalcId } from "./registry";

// Każdy kalkulator w osobnym kawałku kodu: strona ładuje tylko ten, który pokazuje (SSR zostaje, więc wynik jest w HTML).
const CadenceCalc = dynamic(() => import("./CadenceCalc").then((m) => m.CadenceCalc));
const BeepTestCalc = dynamic(() => import("./BeepTestCalc").then((m) => m.BeepTestCalc));
const CarboCalc = dynamic(() => import("./CarboCalc").then((m) => m.CarboCalc));
const CooperCalc = dynamic(() => import("./CooperCalc").then((m) => m.CooperCalc));
const CutoffCalc = dynamic(() => import("./CutoffCalc").then((m) => m.CutoffCalc));
const NetTimeCalc = dynamic(() => import("./NetTimeCalc").then((m) => m.NetTimeCalc));
const CourseCalc = dynamic(() => import("./CourseCalc").then((m) => m.CourseCalc));
const FitnessIndexCalc = dynamic(() => import("./FitnessIndexCalc").then((m) => m.FitnessIndexCalc));
const GelsCalc = dynamic(() => import("./GelsCalc").then((m) => m.GelsCalc));
const HrZonesCalc = dynamic(() => import("./HrZonesCalc").then((m) => m.HrZonesCalc));
const MarathonCalc = dynamic(() => import("./MarathonCalc").then((m) => m.MarathonCalc));
const MilesCalc = dynamic(() => import("./MilesCalc").then((m) => m.MilesCalc));
const TrackLapsCalc = dynamic(() => import("./TrackLapsCalc").then((m) => m.TrackLapsCalc));
const SegmentsCalc = dynamic(() => import("./SegmentsCalc").then((m) => m.SegmentsCalc));
const SpeedCalc = dynamic(() => import("./SpeedCalc").then((m) => m.SpeedCalc));
const RaceFromPaceCalc = dynamic(() => import("./RaceFromPaceCalc").then((m) => m.RaceFromPaceCalc));
const TargetPaceCalc = dynamic(() => import("./TargetPaceCalc").then((m) => m.TargetPaceCalc));
const PaceCalc = dynamic(() => import("./PaceCalc").then((m) => m.PaceCalc));
const PbGapCalc = dynamic(() => import("./PbGapCalc").then((m) => m.PbGapCalc));
const DaylightCalc = dynamic(() => import("./DaylightCalc").then((m) => m.DaylightCalc));
const SlopePaceCalc = dynamic(() => import("./SlopePaceCalc").then((m) => m.SlopePaceCalc));
const KmEffortCalc = dynamic(() => import("./KmEffortCalc").then((m) => m.KmEffortCalc));
const NaismithCalc = dynamic(() => import("./NaismithCalc").then((m) => m.NaismithCalc));
const VerticalSpeedCalc = dynamic(() => import("./VerticalSpeedCalc").then((m) => m.VerticalSpeedCalc));
const TreadmillCalc = dynamic(() => import("./TreadmillCalc").then((m) => m.TreadmillCalc));
const AidSplitsCalc = dynamic(() => import("./AidSplitsCalc").then((m) => m.AidSplitsCalc));
const MonthChallengeCalc = dynamic(() => import("./MonthChallengeCalc").then((m) => m.MonthChallengeCalc));
const ShoeMileageCalc = dynamic(() => import("./ShoeMileageCalc").then((m) => m.ShoeMileageCalc));
const HandicapCalc = dynamic(() => import("./HandicapCalc").then((m) => m.HandicapCalc));
const RouteGradeCalc = dynamic(() => import("./RouteGradeCalc").then((m) => m.RouteGradeCalc));
const CriticalSpeedCalc = dynamic(() => import("./CriticalSpeedCalc").then((m) => m.CriticalSpeedCalc));
const PercentPaceCalc = dynamic(() => import("./PercentPaceCalc").then((m) => m.PercentPaceCalc));
const TrackLaneCalc = dynamic(() => import("./TrackLaneCalc").then((m) => m.TrackLaneCalc));
const TimedRaceCalc = dynamic(() => import("./TimedRaceCalc").then((m) => m.TimedRaceCalc));
const PaceFadeCalc = dynamic(() => import("./PaceFadeCalc").then((m) => m.PaceFadeCalc));
const KmSplitsCalc = dynamic(() => import("./KmSplitsCalc").then((m) => m.KmSplitsCalc));
const EfficiencyFactorCalc = dynamic(() => import("./EfficiencyFactorCalc").then((m) => m.EfficiencyFactorCalc));
const PaceGapCalc = dynamic(() => import("./PaceGapCalc").then((m) => m.PaceGapCalc));
const Yasso800Calc = dynamic(() => import("./Yasso800Calc").then((m) => m.Yasso800Calc));
const TempoSessionCalc = dynamic(() => import("./TempoSessionCalc").then((m) => m.TempoSessionCalc));
const HillRepeatsCalc = dynamic(() => import("./HillRepeatsCalc").then((m) => m.HillRepeatsCalc));
const LadderSessionCalc = dynamic(() => import("./LadderSessionCalc").then((m) => m.LadderSessionCalc));
const StopsPaceCalc = dynamic(() => import("./StopsPaceCalc").then((m) => m.StopsPaceCalc));
const MultisportCalc = dynamic(() => import("./MultisportCalc").then((m) => m.MultisportCalc));
const RunWalkPaceCalc = dynamic(() => import("./RunWalkPaceCalc").then((m) => m.RunWalkPaceCalc));
const WatchPaceCalc = dynamic(() => import("./WatchPaceCalc").then((m) => m.WatchPaceCalc));
const StepsDistanceCalc = dynamic(() => import("./StepsDistanceCalc").then((m) => m.StepsDistanceCalc));
const RunCommuteCalc = dynamic(() => import("./RunCommuteCalc").then((m) => m.RunCommuteCalc));
const IntervalSessionCalc = dynamic(() => import("./IntervalSessionCalc").then((m) => m.IntervalSessionCalc));
const IntensitySplitCalc = dynamic(() => import("./IntensitySplitCalc").then((m) => m.IntensitySplitCalc));
const ShoeCostCalc = dynamic(() => import("./ShoeCostCalc").then((m) => m.ShoeCostCalc));
const DistanceGoalCalc = dynamic(() => import("./DistanceGoalCalc").then((m) => m.DistanceGoalCalc));
const AltitudePaceCalc = dynamic(() => import("./AltitudePaceCalc").then((m) => m.AltitudePaceCalc));
const RaceBudgetCalc = dynamic(() => import("./RaceBudgetCalc").then((m) => m.RaceBudgetCalc));
const Mile1500Calc = dynamic(() => import("./Mile1500Calc").then((m) => m.Mile1500Calc));
const SplitBalanceCalc = dynamic(() => import("./SplitBalanceCalc").then((m) => m.SplitBalanceCalc));
const TimeConvertCalc = dynamic(() => import("./TimeConvertCalc").then((m) => m.TimeConvertCalc));
const LongRunShareCalc = dynamic(() => import("./LongRunShareCalc").then((m) => m.LongRunShareCalc));
const LoopLapsCalc = dynamic(() => import("./LoopLapsCalc").then((m) => m.LoopLapsCalc));
const WeeklyVolumeCalc = dynamic(() => import("./WeeklyVolumeCalc").then((m) => m.WeeklyVolumeCalc));
const PersonalExponentCalc = dynamic(() => import("./PersonalExponentCalc").then((m) => m.PersonalExponentCalc));
const PaceGainCalc = dynamic(() => import("./PaceGainCalc").then((m) => m.PaceGainCalc));
const TrackSplitsCalc = dynamic(() => import("./TrackSplitsCalc").then((m) => m.TrackSplitsCalc));
const WindPaceCalc = dynamic(() => import("./WindPaceCalc").then((m) => m.WindPaceCalc));
const HeatPaceCalc = dynamic(() => import("./HeatPaceCalc").then((m) => m.HeatPaceCalc));
const ShortPaceCalc = dynamic(() => import("./ShortPaceCalc").then((m) => m.ShortPaceCalc));
const OutfitCalc = dynamic(() => import("./OutfitCalc").then((m) => m.OutfitCalc));
const TaperCalc = dynamic(() => import("./TaperCalc").then((m) => m.TaperCalc));
const AnnualGoalCalc = dynamic(() => import("./AnnualGoalCalc").then((m) => m.AnnualGoalCalc));
const MidRaceCalc = dynamic(() => import("./MidRaceCalc").then((m) => m.MidRaceCalc));
const ProgressionCalc = dynamic(() => import("./ProgressionCalc").then((m) => m.ProgressionCalc));
const PredictCalc = dynamic(() => import("./PredictCalc").then((m) => m.PredictCalc));
const RunKcalCalc = dynamic(() => import("./RunKcalCalc").then((m) => m.RunKcalCalc));
const TrainingPacesCalc = dynamic(() => import("./TrainingPacesCalc").then((m) => m.TrainingPacesCalc));

/** Interaktywna część kalkulatora — ta sama na stronie publicznej i w panelu. */
export function CalcWidget({ id }: { id: CalcId }) {
  return (
    <>
      <ResultPeek>
        <ClearableCalc id={id} />
      </ResultPeek>
      <InstallCard nudge texts={installTexts()} />
    </>
  );
}

/**
 * Wspólny przycisk „Wyczyść pola”: pokazuje się dopiero po wpisaniu czegokolwiek albo po wejściu z linku ze stanem.
 * Czyści przez ponowne zamontowanie kalkulatora (nowy `key`) i usunięcie parametrów z adresu (stan czytany tylko przy montowaniu).
 */
export function ClearableCalc({ id }: { id: CalcId }) {
  const [instance, setInstance] = useState(0);
  const [typed, setTyped] = useState(false);
  // Link ze stanem (?...): odczyt adresu bez efektu; po czyszczeniu adres jest pusty, więc kolejny render go zgubi.
  const hasQuery = useSyncExternalStore(
    () => () => {},
    () => window.location.search !== "",
    () => false,
  );
  const dirty = typed || hasQuery;
  const [message, setMessage] = useState("");
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (instance === 0 || !host.current) return;
    const root = host.current;
    const first = () => root.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea");
    const now = first();
    if (now) {
      now.focus();
      return;
    }
    // The calculator is loaded lazily: on a slow phone its fields can appear after this effect. Focus the first one
    // as soon as it mounts (once), so keyboard and screen-reader users still land in the form after "Wyczyść pola".
    const observer = new MutationObserver(() => {
      const el = first();
      if (!el) return;
      observer.disconnect();
      el.focus();
    });
    observer.observe(root, { childList: true, subtree: true });
    const stop = window.setTimeout(() => observer.disconnect(), 5000);
    return () => {
      observer.disconnect();
      window.clearTimeout(stop);
    };
  }, [instance]);

  const clear = () => {
    window.history.replaceState(window.history.state, "", window.location.pathname);
    setInstance((n) => n + 1);
    setTyped(false);
    setMessage(t("calc.common.cleared"));
  };

  return (
    <div ref={host} onInput={() => setTyped(true)} onChange={() => setTyped(true)}>
      {dirty ? (
        <div className="mb-2 flex justify-end print:hidden">
          <Button variant="ghost" size="sm" type="button" onClick={clear}>
            {t("calc.common.clear")}
          </Button>
        </div>
      ) : null}
      <CalcBody key={instance} id={id} />
      <p role="status" aria-live="polite" className="sr-only">
        {message}
      </p>
    </div>
  );
}

function CalcBody({ id }: { id: CalcId }) {
  switch (id) {
    case "pace":
      return <PaceCalc />;
    case "predict":
      return <PredictCalc />;
    case "marathon":
      return <MarathonCalc />;
    case "marathonPace":
      return <RaceFromPaceCalc race="marathon" />;
    case "halfPace":
      return <RaceFromPaceCalc race="hm" />;
    case "tenPace":
      return <RaceFromPaceCalc race="10k" />;
    case "fivePace":
      return <RaceFromPaceCalc race="5k" />;
    case "fiveTarget":
      return <TargetPaceCalc race="5k" />;
    case "tenTarget":
      return <TargetPaceCalc race="10k" />;
    case "halfTarget":
      return <TargetPaceCalc race="hm" />;
    case "marathonTarget":
      return <TargetPaceCalc race="marathon" />;
    case "fifteenPace":
      return <RaceFromPaceCalc race="15k" />;
    case "twentyPace":
      return <RaceFromPaceCalc race="20k" />;
    case "thirtyPace":
      return <RaceFromPaceCalc race="30k" />;
    case "fitnessIndex":
      return <FitnessIndexCalc />;
    case "trainingPaces":
      return <TrainingPacesCalc />;
    case "hrZones":
      return <HrZonesCalc />;
    case "speed":
      return <SpeedCalc />;
    case "milesKm":
      return <MilesCalc />;
    case "trackLaps":
      return <TrackLapsCalc />;
    case "cadence":
      return <CadenceCalc />;
    case "segments":
      return <SegmentsCalc />;
    case "progression":
      return (
        <Suspense fallback={<ToolSpace size="progression" />}>
          <ProgressionCalc />
        </Suspense>
      );
    case "taper":
      return <TaperCalc />;
    case "annualGoal":
      return <AnnualGoalCalc />;
    case "treadmill":
      return <TreadmillCalc />;
    case "slopePace":
      return <SlopePaceCalc />;
    case "kmEffort":
      return <KmEffortCalc />;
    case "verticalSpeed":
      return <VerticalSpeedCalc />;
    case "naismith":
      return <NaismithCalc />;
    case "cutoff":
      return <CutoffCalc />;
    case "aidSplits":
      return <AidSplitsCalc />;
    case "netTime":
      return <NetTimeCalc />;
    case "monthChallenge":
      return <MonthChallengeCalc />;
    case "daylight":
      return <DaylightCalc />;
    case "shoeMileage":
      return <ShoeMileageCalc />;
    case "handicap":
      return <HandicapCalc />;
    case "stopsPace":
      return <StopsPaceCalc />;
    case "multisport":
      return <MultisportCalc />;
    case "runWalkPace":
      return <RunWalkPaceCalc />;
    case "watchPace":
      return <WatchPaceCalc />;
    case "stepsDistance":
      return <StepsDistanceCalc />;
    case "runCommute":
      return <RunCommuteCalc />;
    case "intervalSession":
      return <IntervalSessionCalc />;
    case "intensitySplit":
      return <IntensitySplitCalc />;
    case "shoeCost":
      return <ShoeCostCalc />;
    case "distanceGoal":
      return <DistanceGoalCalc />;
    case "altitudePace":
      return <AltitudePaceCalc />;
    case "raceBudget":
      return <RaceBudgetCalc />;
    case "mile1500":
      return <Mile1500Calc />;
    case "splitBalance":
      return <SplitBalanceCalc />;
    case "routeGrade":
      return <RouteGradeCalc />;
    case "criticalSpeed":
      return <CriticalSpeedCalc />;
    case "yasso800":
      return <Yasso800Calc />;
    case "tempoSession":
      return <TempoSessionCalc />;
    case "hillRepeats":
      return <HillRepeatsCalc />;
    case "ladderSession":
      return <LadderSessionCalc />;
    case "beepTest":
      return <BeepTestCalc />;
    case "efficiencyFactor":
      return <EfficiencyFactorCalc />;
    case "timedRace":
      return <TimedRaceCalc />;
    case "paceFade":
      return <PaceFadeCalc />;
    case "paceGap":
      return <PaceGapCalc />;
    case "timeConvert":
      return <TimeConvertCalc />;
    case "longRunShare":
      return <LongRunShareCalc />;
    case "percentPace":
      return <PercentPaceCalc />;
    case "trackLane":
      return <TrackLaneCalc />;
    case "kmSplits":
      return <KmSplitsCalc />;
    case "loopLaps":
      return <LoopLapsCalc />;
    case "weeklyVolume":
      return <WeeklyVolumeCalc />;
    case "personalExponent":
      return <PersonalExponentCalc />;
    case "paceGain":
      return <PaceGainCalc />;
    case "trackSplits":
      return <TrackSplitsCalc />;
    case "wind":
      return <WindPaceCalc />;
    case "heat":
      return <HeatPaceCalc />;
    case "shortPace":
      return <ShortPaceCalc />;
    case "outfit":
      return <OutfitCalc />;
    case "midRace":
      return <MidRaceCalc />;
    case "pbGap":
      return <PbGapCalc />;
    case "cooper":
      return <CooperCalc />;
    case "runKcal":
      return <RunKcalCalc />;
    case "course":
      return <CourseCalc />;
    case "carbo":
      return <CarboCalc />;
    case "gels":
      return <GelsCalc />;
  }
}
