"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { kmToSwimPace, MULTISPORT_RANGE, multisportTimes, swimSpeedKmh, swimToKmPace, TRIATHLON_PRESETS, type TriathlonPreset } from "@wydolni/core/multisport-pace";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, numberValue, paceValue, SelectField } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** „Tempo: pływanie, rower, bieg”: trzy jednostki w jednym miejscu + czasy etapów na dystansach triathlonu. Liczy @wydolni/core. */
export function MultisportCalc() {
  const base = "calc.calculators.multisport";
  const [swim, setSwim] = useState("");
  const [bike, setBike] = useState("");
  const [run, setRun] = useState("");
  const [preset, setPreset] = useState<TriathlonPreset["id"]>("olympic");

  const swimClock = clockValue(swim);
  const swimS = swimClock !== null && swimClock >= MULTISPORT_RANGE.swimSPer100m.min && swimClock <= MULTISPORT_RANGE.swimSPer100m.max ? swimClock : null;
  const bikeKmh = numberValue(bike, MULTISPORT_RANGE.bikeKmh.min - 0.01, MULTISPORT_RANGE.bikeKmh.max);
  const runS = paceValue(run, "km");
  const runOk = runS !== null && runS >= MULTISPORT_RANGE.runSPerKm.min && runS <= MULTISPORT_RANGE.runSPerKm.max;

  const times = swimS !== null && bikeKmh !== null && runOk ? multisportTimes({ swimSPer100m: swimS, bikeKmh, runSPerKm: runS }, preset) : null;
  const options = TRIATHLON_PRESETS.map((p) => ({ value: p.id, label: t(`${base}.presets.${p.id}`) }));

  const conversions = [
    swimS !== null
      ? { label: t(`${base}.fromSwim`), value: `${formatDecimal(swimSpeedKmh(swimS)!, 1)} km/h · ${formatPace(swimToKmPace(swimS)!)} /km` }
      : null,
    bikeKmh !== null ? { label: t(`${base}.fromBike`), value: `${formatPace(3600 / bikeKmh)} /km` } : null,
    runOk ? { label: t(`${base}.fromRun`), value: `${formatDuration(kmToSwimPace(runS)!)} /100 m · ${formatDecimal(3600 / runS, 1)} km/h` } : null,
  ].filter((x): x is { label: string; value: string } => x !== null);

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.swimLabel`)} hint={t(`${base}.swimHint`)} value={swim} onChange={setSwim} placeholder={t(`${base}.swimPlaceholder`)} error={t(`${base}.swimError`)} valid={swimS !== null} />
          <CalcField label={t(`${base}.bikeLabel`)} hint={t(`${base}.bikeHint`)} value={bike} onChange={setBike} error={t(`${base}.bikeError`)} valid={bikeKmh !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.runLabel`)} value={run} onChange={setRun} placeholder={t("calc.common.pacePlaceholder")} error={t("calc.common.errors.pace")} valid={runOk} />
          <SelectField label={t(`${base}.presetLabel`)} value={preset} options={options} onChange={setPreset} />
        </>
      }
      result={
        times ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(times.totalS)} />
            <ResultList
              items={[
                { label: t(`${base}.swimLeg`), value: formatDuration(times.swimS) },
                { label: t(`${base}.bikeLeg`), value: formatDuration(times.bikeS) },
                { label: t(`${base}.runLeg`), value: formatDuration(times.runS) },
              ]}
            />
            <ResultList items={conversions} />
          </div>
        ) : conversions.length > 0 ? (
          <div className="flex flex-col gap-4">
            <ResultList items={conversions} />
            <ResultEmpty text={t(`${base}.partial`)} />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
