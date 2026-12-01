"use client";

import { useState } from "react";
import { cutoffMargin, formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { gainMeters } from "./KmEffortCalc";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Limit czasowy na punkcie kontrolnym: wymagane tempo i zapas względem własnego tempa na km-effort. Liczy @wydolni/core. */
export function CutoffCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "custom", custom: "" });
  const [gain, setGain] = useState("");
  const [cutoff, setCutoff] = useState("");
  const [own, setOwn] = useState("");
  const [stops, setStops] = useState("");
  const base = "calc.calculators.cutoff";

  const km = distanceKm(distance, "km");
  const gainM = gainMeters(gain);
  const cutoffS = clockValue(cutoff);
  const ownS = own.trim() === "" ? undefined : clockValue(own);
  const stopsMin = stops.trim() === "" ? 0 : parseDecimal(stops);
  const stopsValid = stopsMin !== null && stopsMin <= 600;
  const result =
    km !== null && gainM !== null && cutoffS !== null && ownS !== null && stopsValid ? cutoffMargin(km, gainM, cutoffS, ownS, Math.round(stopsMin * 60)) : null;

  const items = result
    ? [
        ...(result.requiredMovingPaceSecPerEffortKm !== null
          ? [{ label: t(`${base}.movingPaceLabel`), value: formatPace(Math.round(result.requiredMovingPaceSecPerEffortKm)), unit: t("calc.common.perKm") }]
          : []),
        { label: t(`${base}.effortPaceLabel`), value: formatPace(Math.round(result.requiredPaceSecPerEffortKm)), unit: t("calc.common.perKm") },
        ...(result.estimatedSeconds !== null && result.marginSeconds !== null
          ? [
              { label: t(`${base}.estimateLabel`), value: formatDuration(Math.round(result.estimatedSeconds)) },
              {
                label: t(result.marginSeconds >= 0 ? `${base}.marginLabel` : `${base}.deficitLabel`),
                value: formatDuration(Math.round(Math.abs(result.marginSeconds))),
              },
            ]
          : []),
      ]
    : [];

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField value={distance} onChange={setDistance} />
          <CalcField
            label={t(`${base}.gainLabel`)}
            value={gain}
            onChange={setGain}
            error={t(`${base}.gainError`)}
            valid={gainM !== null}
            inputMode="numeric"
          />
          <TimeField label={t(`${base}.cutoffLabel`)} hint={t(`${base}.cutoffHint`)} value={cutoff} onChange={setCutoff} />
          <CalcField
            label={t(`${base}.ownPaceLabel`)}
            hint={t(`${base}.ownPaceHint`)}
            value={own}
            onChange={setOwn}
            error={t(`${base}.ownPaceError`)}
            valid={own.trim() === "" || ownS !== null}
            placeholder={t("calc.common.pacePlaceholder")}
          />
          <CalcField
            label={t(`${base}.stopsLabel`)}
            hint={t(`${base}.stopsHint`)}
            value={stops}
            onChange={setStops}
            error={t(`${base}.stopsError`)}
            valid={stopsValid}
            inputMode="numeric"
          />
        </>
      }
      result={
        result && km !== null ? (
          <div className="flex flex-col gap-4">
            <ResultHero
              label={t(`${base}.result`)}
              value={formatPace(Math.round(result.requiredPaceSecPerKm))}
              unit={t("calc.common.perKm")}
              note={t(`${base}.resultNote`, { effort: formatDecimal(result.effortKm, 1) })}
            />
            <ResultList items={items} />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
