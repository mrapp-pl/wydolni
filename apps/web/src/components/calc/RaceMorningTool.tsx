"use client";

import { useState } from "react";
import { parseTimeOfDay } from "@wydolni/core/calculators";
import { RACE_MORNING_RANGE, raceMorningPlan } from "@wydolni/core/race-morning";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { CalcField } from "./fields";
import { ResultEmpty, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

const PATH = "/narzedzia/poranek-startu";

/** Liczba całkowita minut z pola w zakresie; null = puste lub błędne. */
function minutes(text: string, range: { min: number; max: number }): number | null {
  const s = text.trim();
  if (!/^\d{1,3}$/.test(s)) return null;
  const n = Number(s);
  return n >= range.min && n <= range.max ? n : null;
}

/** „Poranek startu”: godzina startu + dojazd i przygotowania → godziny od pobudki do strefy startu. Liczy @wydolni/core. */
export function RaceMorningTool() {
  const base = "calc.raceMorning";
  const R = RACE_MORNING_RANGE;
  const [start, setStart] = useState("");
  const [travel, setTravel] = useState("");
  const [prep, setPrep] = useState("60");
  const [venue, setVenue] = useState("45");
  const [warmup, setWarmup] = useState("15");

  useLinkState("raceMorning", (s) => {
    const h = s.startH ?? "";
    setStart(h === "" ? "" : `${h}:${(s.startM ?? "0").padStart(2, "0")}`);
    setTravel(s.travel ?? "");
    setPrep(s.prep ?? "60");
    setVenue(s.venue ?? "45");
    setWarmup(s.warmup ?? "15");
  });

  const startSeconds = parseTimeOfDay(start);
  const travelN = minutes(travel, R.travelMin);
  const prepN = minutes(prep, R.prepMin);
  const venueN = minutes(venue, R.venueMin);
  const warmupN = minutes(warmup, R.warmupMin);
  const plan =
    startSeconds !== null && travelN !== null && prepN !== null && venueN !== null && warmupN !== null
      ? raceMorningPlan({ startSeconds, travelMin: travelN, prepMin: prepN, venueMin: venueN, warmupMin: warmupN })
      : null;
  const err = (r: { min: number; max: number }) => t(`${base}.minutesError`, { min: String(r.min), max: String(r.max) });
  // godzina startu w linku: osobno godzina i minuty (kalkulator je składa z powrotem)
  const [startH, startM] = start.includes(":") || start.includes(".") ? start.split(/[:.]/) : ["", ""];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl items-start gap-3 sm:grid-cols-2 print:hidden">
        <CalcField label={t(`${base}.start`)} value={start} onChange={setStart} placeholder={t(`${base}.startHint`)} error={t(`${base}.startError`)} valid={start === "" || startSeconds !== null} />
        <CalcField label={t(`${base}.travel`)} value={travel} onChange={setTravel} error={err(R.travelMin)} valid={travel === "" || travelN !== null} inputMode="numeric" />
        <CalcField label={t(`${base}.prep`)} value={prep} onChange={setPrep} error={err(R.prepMin)} valid={prepN !== null} inputMode="numeric" />
        <CalcField label={t(`${base}.venue`)} hint={t(`${base}.venueHint`)} value={venue} onChange={setVenue} error={err(R.venueMin)} valid={venueN !== null} inputMode="numeric" />
        <CalcField label={t(`${base}.warmup`)} value={warmup} onChange={setWarmup} error={err(R.warmupMin)} valid={warmupN !== null} inputMode="numeric" />
      </div>
      {plan ? (
        <div className="pace-band flex max-w-xl flex-col gap-3">
          <p className="hidden text-lg font-bold print:block">
            {t(`${base}.printTitle`)}: {t(`${base}.steps.start`)} {start}
          </p>
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[{ label: t(`${base}.colStep`) }, { label: t(`${base}.colClock`), numeric: true }, { label: t(`${base}.colBefore`), numeric: true }]}
            rows={plan.map((s) => [
              t(`${base}.steps.${s.id}`),
              s.previousDay ? `${s.clock.slice(0, 5)} (${t(`${base}.previousDay`)})` : s.clock.slice(0, 5),
              s.minutesBefore > 0 ? t(`${base}.before`, { minutes: String(s.minutesBefore) }) : "–",
            ])}
          />
          <p className="text-sm text-muted">{t(`${base}.note`)}</p>
          <PrintFooter path={PATH} />
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <Button type="button" onClick={() => window.print()}>
              {t(`${base}.print`)}
            </Button>
          </div>
          <ShareResult id="raceMorning" state={{ startH: String(Number(startH)), startM: String(Number(startM)), travel, prep, venue, warmup }} />
        </div>
      ) : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
