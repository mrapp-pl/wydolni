"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { tempoSession, TEMPO_SESSION_RANGE, type TempoSessionMode } from "@wydolni/core/tempo-session";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote, ResultTable } from "./results";

/** Liczba z pola w zakresie [min, max]; `integer` wymusza liczbę całkowitą. null = puste lub błędne. */
function rangedNumber(text: string, min: number, max: number, integer = false): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

/** „Rozpiska biegu tempowego i progresywnego”: tempo, czas i krok → odcinki z tempem i dystansem. Liczy @wydolni/core. */
export function TempoSessionCalc() {
  const base = "calc.calculators.tempoSession";
  const R = TEMPO_SESSION_RANGE;
  const [mode, setMode] = useState<TempoSessionMode>("tempo");
  const [pace, setPace] = useState("");
  const [minutes, setMinutes] = useState("");
  const [segments, setSegments] = useState("4");
  const [step, setStep] = useState("10");
  const [warmup, setWarmup] = useState("");
  const [cooldown, setCooldown] = useState("");

  const paceS = paceValue(pace, "km");
  const minutesN = rangedNumber(minutes, R.mainMinutes.min, R.mainMinutes.max);
  const segmentsN = rangedNumber(segments, R.segments.min, R.segments.max, true);
  const stepN = rangedNumber(step, R.stepSPerKm.min, R.stepSPerKm.max);
  // Puste pole rozgrzewki lub schłodzenia znaczy „brak”; błędny wpis blokuje wynik.
  const warmupN = warmup.trim() === "" ? 0 : rangedNumber(warmup, R.warmupMinutes.min, R.warmupMinutes.max);
  const cooldownN = cooldown.trim() === "" ? 0 : rangedNumber(cooldown, R.warmupMinutes.min, R.warmupMinutes.max);

  const progressive = mode === "progressive";
  const ready = paceS !== null && minutesN !== null && warmupN !== null && cooldownN !== null && (!progressive || (segmentsN !== null && stepN !== null));
  const r = ready
    ? tempoSession({
        mode,
        mainMinutes: minutesN,
        paceSPerKm: paceS,
        segments: segmentsN ?? undefined,
        stepSPerKm: stepN ?? undefined,
        warmupMinutes: warmupN,
        cooldownMinutes: cooldownN,
      })
    : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t(`${base}.mode`)}
            value={mode}
            onChange={setMode}
            options={[
              { value: "tempo", label: t(`${base}.modeTempo`) },
              { value: "progressive", label: t(`${base}.modeProgressive`) },
            ]}
          />
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.minutesLabel`)} hint={t(`${base}.minutesHint`)} value={minutes} onChange={setMinutes} error={t(`${base}.minutesError`)} valid={minutesN !== null} inputMode="decimal" />
          {progressive ? (
            <>
              <CalcField label={t(`${base}.segmentsLabel`)} hint={t(`${base}.segmentsHint`)} value={segments} onChange={setSegments} error={t(`${base}.segmentsError`)} valid={segmentsN !== null} inputMode="numeric" />
              <CalcField label={t(`${base}.stepLabel`)} hint={t(`${base}.stepHint`)} value={step} onChange={setStep} error={t(`${base}.stepError`)} valid={stepN !== null} inputMode="decimal" />
            </>
          ) : null}
          <CalcField label={t(`${base}.warmupLabel`)} hint={t(`${base}.warmupHint`)} value={warmup} onChange={setWarmup} error={t(`${base}.warmupError`)} valid={warmupN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.cooldownLabel`)} hint={t(`${base}.cooldownHint`)} value={cooldown} onChange={setCooldown} error={t(`${base}.cooldownError`)} valid={cooldownN !== null} inputMode="decimal" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.mainKm, 2)} unit="km" />
            <ResultList
              items={[
                { label: t(`${base}.avgPace`), value: formatPace(Math.round(r.averagePaceSPerKm)), unit: "/km" },
                { label: t(`${base}.mainTime`), value: formatDuration(r.mainSeconds) },
                { label: t(`${base}.totalTime`), value: formatDuration(r.totalSeconds) },
              ]}
            />
            {progressive ? (
              <ResultTable
                label={t(`${base}.tableLabel`)}
                columns={[
                  { label: t(`${base}.colSegment`), numeric: true },
                  { label: t(`${base}.colPace`), numeric: true },
                  { label: t(`${base}.colTime`), numeric: true },
                  { label: t(`${base}.colKm`), numeric: true },
                ]}
                rows={r.segments.map((s, i) => [String(i + 1), formatPace(Math.round(s.paceSPerKm)), formatDuration(s.seconds), formatDecimal(s.km, 2)])}
              />
            ) : null}
          </div>
        ) : ready ? (
          <ResultNote tone="warn">{t(`${base}.invalid`)}</ResultNote>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
