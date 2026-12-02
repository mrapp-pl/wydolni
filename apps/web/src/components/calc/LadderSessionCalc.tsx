"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { ladderSession, LADDER_SESSION_RANGE, parseSegmentList } from "@wydolni/core/ladder-session";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultTable } from "./results";

/** „Drabinka odcinków”: lista długości + tempo + przerwa → dystans, czasy odcinków i całej serii. Liczy @wydolni/core. */
export function LadderSessionCalc() {
  const base = "calc.calculators.ladderSession";
  const R = LADDER_SESSION_RANGE;
  const [segments, setSegments] = useState("");
  const [pace, setPace] = useState("");
  const [rest, setRest] = useState("");

  const lengths = parseSegmentList(segments);
  const paceS = paceValue(pace, "km");
  const restN = (() => {
    const n = parseDecimal(rest);
    return n !== null && n >= R.restS.min && n <= R.restS.max ? n : null;
  })();
  const r = lengths !== null && paceS !== null && restN !== null ? ladderSession({ segmentsM: lengths, paceSPerKm: paceS, restSeconds: restN }) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.segmentsLabel`)} hint={t(`${base}.segmentsHint`)} value={segments} onChange={setSegments} error={t(`${base}.segmentsError`)} valid={lengths !== null} inputMode="text" />
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.restLabel`)} hint={t(`${base}.restHint`)} value={rest} onChange={setRest} error={t(`${base}.restError`)} valid={restN !== null} inputMode="decimal" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(Math.round(r.totalSeconds))} />
            <ResultList
              items={[
                { label: t(`${base}.workKm`), value: formatDecimal(r.workKm, 2), unit: "km" },
                { label: t(`${base}.workTime`), value: formatDuration(Math.round(r.workSeconds)) },
                { label: t(`${base}.restTime`), value: formatDuration(r.restSeconds) },
              ]}
            />
            <ResultTable
              label={t(`${base}.tableLabel`)}
              columns={[{ label: t(`${base}.colSegment`), numeric: true }, { label: t(`${base}.colMeters`), numeric: true }, { label: t(`${base}.colTime`), numeric: true }]}
              rows={r.segments.map((s, i) => [String(i + 1), String(s.meters), formatDuration(Math.round(s.seconds))])}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
