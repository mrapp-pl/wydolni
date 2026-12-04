"use client";

import { useState } from "react";
import { formatDecimal, parseDecimalInRange, parseNumberInRange } from "@wydolni/core/calculators";
import { EVENT_DEFAULT_AID_SPACING_KM, EVENT_DEFAULT_CUPS_PER_PASS, EVENT_DEFAULT_MARSHAL_SPACING_KM, eventPlan } from "@wydolni/core/event-plan";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintButton } from "@/components/ui/PrintButton";
import { CalcField, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";

const wholeNumber = (text: string, max: number): number | null => {
  const n = parseNumberInRange(text, 0, max);
  return n !== null && Number.isInteger(n) ? n : null;
};

/** Planer małego wydarzenia: uczestnicy, dystans, pętle, najwolniejsze tempo → punkty, kubki, zamknięcie trasy. Liczy @wydolni/core; nic się nie zapisuje. */
export function EventPlannerTool() {
  const base = "clubs.planner";
  const [participants, setParticipants] = useState("");
  const [distance, setDistance] = useState("");
  const [loops, setLoops] = useState("1");
  const [pace, setPace] = useState("");
  const [marshalSpacing, setMarshalSpacing] = useState(formatDecimal(EVENT_DEFAULT_MARSHAL_SPACING_KM, 0));
  const [aidSpacing, setAidSpacing] = useState(formatDecimal(EVENT_DEFAULT_AID_SPACING_KM, 0));
  const [cups, setCups] = useState(formatDecimal(EVENT_DEFAULT_CUPS_PER_PASS, 0));

  const p = wholeNumber(participants, 100_000);
  const d = parseNumberInRange(distance, 0, 300);
  const l = wholeNumber(loops, 100);
  const slow = paceValue(pace, "km");
  const ms = parseNumberInRange(marshalSpacing, 0, 50);
  const as = parseNumberInRange(aidSpacing, 0, 50);
  const cp = parseDecimalInRange(cups, 0, 10);
  const result = p !== null && d !== null && l !== null && slow !== null && ms !== null && as !== null && cp !== null
    ? eventPlan({ participants: p, distanceKm: d, loops: l, slowestPaceSecPerKm: slow, marshalSpacingKm: ms, aidSpacingKm: as, cupsPerPass: cp })
    : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl items-start gap-3 sm:grid-cols-2 print:hidden">
        <CalcField label={t(`${base}.participants`)} value={participants} onChange={setParticipants} error={t(`${base}.wholeError`)} valid={participants === "" || p !== null} />
        <CalcField label={t(`${base}.distance`)} hint={t(`${base}.distanceHint`)} value={distance} onChange={setDistance} error={t(`${base}.numberError`)} valid={distance === "" || d !== null} />
        <CalcField label={t(`${base}.loops`)} value={loops} onChange={setLoops} error={t(`${base}.wholeError`)} valid={l !== null} />
        <PaceField value={pace} onChange={setPace} unit="km" />
        <CalcField label={t(`${base}.marshalSpacing`)} value={marshalSpacing} onChange={setMarshalSpacing} error={t(`${base}.numberError`)} valid={ms !== null} />
        <CalcField label={t(`${base}.aidSpacing`)} value={aidSpacing} onChange={setAidSpacing} error={t(`${base}.numberError`)} valid={as !== null} />
        <CalcField label={t(`${base}.cups`)} value={cups} onChange={setCups} error={t(`${base}.numberError`)} valid={cp !== null} />
      </div>
      {result ? (
        <div className="flex max-w-xl flex-col gap-4">
          <ResultHero label={t(`${base}.resultLabel`)} value={formatDuration(result.closingSeconds)} note={t(`${base}.resultNote`)} />
          <ResultList
            items={[
              { label: t(`${base}.marshals`), value: String(result.marshalPoints) },
              { label: t(`${base}.stations`), value: String(result.aidStations) },
              { label: t(`${base}.passes`), value: String(result.aidPassesPerRunner) },
              { label: t(`${base}.cupsResult`), value: String(result.cups) },
              { label: t(`${base}.loopLength`), value: formatDecimal(result.loopKm, 2), unit: "km" },
            ]}
          />
          <ResultNote>{t(`${base}.note`)}</ResultNote>
          <div>
            <PrintButton label={t(`${base}.print`)} />
          </div>
        </div>
      ) : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
