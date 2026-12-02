import { useState } from "react";
import { cutoffMargin, formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, clockValue, DistancePicker, distanceKm, ResultEmpty, ResultHero, ResultRow, TimeInput, type DistanceValue } from "./parts";

// Wzór: apps/web/src/components/calc/CutoffCalc.tsx. Liczy wyłącznie cutoffMargin z @wydolni/core.

const base = "calc.calculators.cutoff";

/** Metry przewyższenia w górę: 0 lub więcej, do 20 000 (pusty tekst = brak wartości). */
const gainMeters = (text: string) => {
  const n = parseDecimal(text);
  return n !== null && n <= 20000 ? n : null;
};

export function CutoffCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "custom", custom: "" });
  const [gain, setGain] = useState("");
  const [cutoff, setCutoff] = useState("");
  const [own, setOwn] = useState("");
  const [stops, setStops] = useState("");

  const km = distanceKm(distance, "km");
  const gainM = gainMeters(gain);
  const cutoffS = clockValue(cutoff);
  const ownS = own.trim() === "" ? undefined : clockValue(own);
  const stopsMin = stops.trim() === "" ? 0 : parseDecimal(stops);
  const stopsValid = stopsMin !== null && stopsMin <= 600;
  const result =
    km !== null && gainM !== null && cutoffS !== null && ownS !== null && stopsValid ? cutoffMargin(km, gainM, cutoffS, ownS, Math.round(stopsMin * 60)) : null;
  const perKm = t("calc.common.perKm");

  const rows: string[][] = [];
  if (result) {
    if (result.requiredMovingPaceSecPerEffortKm !== null) {
      rows.push([t(`${base}.movingPaceLabel`), `${formatPace(Math.round(result.requiredMovingPaceSecPerEffortKm))} ${perKm}`]);
    }
    rows.push([t(`${base}.effortPaceLabel`), `${formatPace(Math.round(result.requiredPaceSecPerEffortKm))} ${perKm}`]);
    if (result.estimatedSeconds !== null && result.marginSeconds !== null) {
      rows.push([t(`${base}.estimateLabel`), formatDuration(Math.round(result.estimatedSeconds))]);
      rows.push([t(result.marginSeconds >= 0 ? `${base}.marginLabel` : `${base}.deficitLabel`), formatDuration(Math.round(Math.abs(result.marginSeconds)))]);
    }
  }

  return (
    <>
      <Card>
        <DistancePicker value={distance} onChange={setDistance} unit="km" />
        <CalcInput label={t(`${base}.gainLabel`)} value={gain} onChange={setGain} error={t(`${base}.gainError`)} valid={gainM !== null} keyboard="number" />
        <TimeInput label={t(`${base}.cutoffLabel`)} hint={`${t(`${base}.cutoffHint`)} ${t("calc.mobile.timeHint")}`} value={cutoff} onChange={setCutoff} />
        <CalcInput
          label={t(`${base}.ownPaceLabel`)}
          hint={`${t(`${base}.ownPaceHint`)} ${t("calc.mobile.timeHint")}`}
          value={own}
          onChange={setOwn}
          error={t(`${base}.ownPaceError`)}
          valid={own.trim() === "" || ownS !== null}
        />
        <CalcInput label={t(`${base}.stopsLabel`)} hint={t(`${base}.stopsHint`)} value={stops} onChange={setStops} error={t(`${base}.stopsError`)} valid={stopsValid} keyboard="number" />
      </Card>

      <Card accessibilityLiveRegion="polite">
        {result === null ? (
          <ResultEmpty text={t(`${base}.empty`)} />
        ) : (
          <>
            <ResultHero
              label={t(`${base}.result`)}
              value={formatPace(Math.round(result.requiredPaceSecPerKm))}
              unit={perKm}
              note={t(`${base}.resultNote`, { effort: formatDecimal(result.effortKm, 1) })}
            />
            {rows.map((cells, i) => (
              <ResultRow key={i} first={i === 0} cells={cells} />
            ))}
          </>
        )}
      </Card>
    </>
  );
}
