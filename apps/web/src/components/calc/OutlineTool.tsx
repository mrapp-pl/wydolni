"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { formatDecimal } from "@wydolni/core/calculators";
import { outlineMessage } from "@wydolni/core/outline-message";
import { OUTLINE_LIMITS } from "@wydolni/core/outline-timeline";
import { outlineFromState, parseOutlineState, serializeOutlineState, type OutlineState } from "@wydolni/core/outline-url";
import { parseClockTime } from "@wydolni/core/race-day";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { CalcField, numberValue, paceValue } from "./fields";

const intText = (text: string, r: { min: number; max: number }): number | null => {
  const n = numberValue(text, r.min - 1, r.max);
  return n !== null && Number.isInteger(n) ? n : null;
};

const timeText = (text: string): string | null => {
  const s = text.trim();
  const m = parseClockTime(s);
  return m !== null && m < 1440 && /^\d{1,2}:\d{2}$/.test(s) ? s.padStart(5, "0") : null;
};

/** „Konspekt zajęć”: rozgrzewka, część główna z odcinków i schłodzenie → godziny, czas, dystans; wydruk i link. Liczy @wydolni/core. */
export function OutlineTool() {
  const base = "calc.outline";
  const params = useSearchParams();
  const [initial] = useState(() => parseOutlineState(params));
  const [start, setStart] = useState(initial.startTime);
  const [warmup, setWarmup] = useState(String(initial.warmupMin));
  const [reps, setReps] = useState(String(initial.reps));
  const [distance, setDistance] = useState(String(initial.distanceM));
  const [pace, setPace] = useState(formatDuration(initial.paceSPerKm));
  const [rest, setRest] = useState(String(initial.restS));
  const [cooldown, setCooldown] = useState(String(initial.cooldownMin));
  const [message, setMessage] = useTransientState("");

  const startOk = timeText(start);
  const warmupN = intText(warmup, OUTLINE_LIMITS.minutes);
  const repsN = intText(reps, OUTLINE_LIMITS.reps);
  const distanceN = intText(distance, OUTLINE_LIMITS.distanceM);
  const paceN = paceValue(pace, "km");
  const restN = intText(rest, OUTLINE_LIMITS.restS) ?? (rest.trim() === "0" ? 0 : null);
  const cooldownN = intText(cooldown, OUTLINE_LIMITS.minutes);

  const state: OutlineState | null =
    startOk !== null && warmupN !== null && repsN !== null && distanceN !== null && paceN !== null && restN !== null && cooldownN !== null
      ? { startTime: startOk, warmupMin: warmupN, reps: repsN, distanceM: distanceN, paceSPerKm: Math.round(paceN), restS: restN, cooldownMin: cooldownN }
      : null;
  const timeline = state ? outlineFromState(state) : null;

  const href = () => `${window.location.pathname}${state ? serializeOutlineState(state) : ""}`;
  const syncUrl = () => window.history.replaceState(null, "", href());
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href()}`);
      setMessage(t(`${base}.linkCopied`));
    } catch {
      setMessage(t(`${base}.copyFailed`));
    }
  };

  const shareMessage = async () => {
    if (!state || !timeline) return;
    const text = outlineMessage(
      timeline,
      {
        header: t(`${base}.messageHeader`, { time: state.startTime }),
        parts: { warmup: t(`${base}.part.warmup`), main: t(`${base}.part.main`), cooldown: t(`${base}.part.cooldown`) },
        mainText: t(`${base}.mainText`, { reps: state.reps, distance: state.distanceM, pace: formatPace(state.paceSPerKm), rest: formatDuration(state.restS) }),
        nextDay: t(`${base}.nextDay`),
        summary: t(`${base}.messageSummary`, { end: timeline.endTime, duration: formatDuration(timeline.totalS), km: formatDecimal(timeline.totalKm, 1) }),
      },
      `${window.location.origin}${href()}`,
    );
    try {
      await navigator.clipboard.writeText(text);
      setMessage(t(`${base}.messageCopied`));
    } catch {
      setMessage(t(`${base}.copyFailed`));
    }
  };

  const day = (offset: number) => (offset > 0 ? ` ${t(`${base}.nextDay`)}` : "");

  return (
    <div className="print-area flex flex-col gap-6" onBlur={syncUrl}>
      <div className="grid gap-3 sm:grid-cols-2 print:hidden">
        <CalcField label={t(`${base}.start`)} value={start} onChange={setStart} placeholder={t(`${base}.startPlaceholder`)} error={t(`${base}.startError`)} valid={startOk !== null} />
        <CalcField label={t(`${base}.warmup`)} value={warmup} onChange={setWarmup} error={t(`${base}.minutesError`)} valid={warmupN !== null} inputMode="numeric" />
        <CalcField label={t(`${base}.reps`)} value={reps} onChange={setReps} error={t(`${base}.repsError`)} valid={repsN !== null} inputMode="numeric" />
        <CalcField label={t(`${base}.distance`)} value={distance} onChange={setDistance} error={t(`${base}.distanceError`)} valid={distanceN !== null} inputMode="numeric" />
        <CalcField label={t(`${base}.pace`)} value={pace} onChange={setPace} placeholder={t("calc.common.pacePlaceholder")} error={t("calc.common.errors.pace")} valid={paceN !== null} />
        <CalcField label={t(`${base}.rest`)} hint={t(`${base}.restHint`)} value={rest} onChange={setRest} error={t(`${base}.restError`)} valid={restN !== null} inputMode="numeric" />
        <CalcField label={t(`${base}.cooldown`)} value={cooldown} onChange={setCooldown} error={t(`${base}.minutesError`)} valid={cooldownN !== null} inputMode="numeric" />
      </div>

      <div className="flex flex-col gap-3" aria-live="polite">
        <p className="hidden text-lg font-bold print:block">{t(`${base}.printTitle`)}</p>
        {timeline && state ? (
          <>
            <p className="text-md text-ink">
              {t(`${base}.summary`, { end: `${timeline.endTime}${day(timeline.endDayOffset)}`, duration: formatDuration(timeline.totalS), km: formatDecimal(timeline.totalKm, 1) })}
            </p>
            <ScrollRegion label={t(`${base}.tableLabel`)}>
              <table className="w-full border-collapse text-md">
                <caption className="sr-only">{t(`${base}.tableLabel`)}</caption>
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">{t(`${base}.colPart`)}</th>
                    <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t(`${base}.colTime`)}</th>
                    <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t(`${base}.colDuration`)}</th>
                    <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t(`${base}.colKm`)}</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline.rows.map((r) => (
                    <tr key={r.kind} className="border-b border-line last:border-b-0">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">
                        {t(`${base}.part.${r.kind}`)}
                        {r.kind === "main" ? (
                          <span className="block text-sm font-normal text-muted">
                            {t(`${base}.mainText`, { reps: state.reps, distance: state.distanceM, pace: formatPace(state.paceSPerKm), rest: formatDuration(state.restS) })}
                          </span>
                        ) : null}
                      </th>
                      <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">
                        {r.start}–{r.end}
                        {day(r.endDayOffset)}
                      </td>
                      <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatDuration(r.durationS)}</td>
                      <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{r.distanceKm === null ? "—" : formatDecimal(r.distanceKm, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
            <p className="text-sm text-muted">{t(`${base}.kmNote`)}</p>
          </>
        ) : (
          <p className="text-md text-muted print:hidden" role="status">{t(`${base}.invalid`)}</p>
        )}
        <PrintFooter path="/narzedzia/konspekt-zajec" />
        <p className="hidden text-sm print:block">{t(`${base}.template`)}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button type="button" onClick={() => window.print()} disabled={!timeline}>
          {t(`${base}.print`)}
        </Button>
        <Button type="button" variant="secondary" onClick={share} disabled={!state}>
          {t(`${base}.share`)}
        </Button>
        <Button type="button" variant="secondary" onClick={shareMessage} disabled={!state}>
          {t(`${base}.shareMessage`)}
        </Button>
        <span role="status" className="text-sm text-muted">{message}</span>
      </div>
    </div>
  );
}
