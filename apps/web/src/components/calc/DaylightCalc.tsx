"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { isIsoDate, todayLocal } from "@wydolni/core/calendar";
import {
  DAYLIGHT_CITIES,
  DEFAULT_DAYLIGHT_CITY,
  daylightForDay,
  daylightSeries,
  formatClockMinutes,
  formatDayLength,
  latestStartMinutes,
} from "@wydolni/core/daylight";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, LiveAnnounce, SelectField, numberValue } from "./fields";
import { ResultEmpty, ResultList, ResultNote, ResultTable } from "./results";

const base = "calc.calculators.daylight";
const subscribeNever = () => () => undefined;
const cityOptions = DAYLIGHT_CITIES.map((c) => ({ value: c.id, label: c.name }));

/** „RRRR-MM-DD” → „D.MM” (polski zapis, bez stref czasowych). */
const plShort = (iso: string) => `${Number(iso.slice(8, 10))}.${iso.slice(5, 7)}`;

/** Do której zdążysz pobiec przy świetle: wschód, zachód i zmierzch w wybranym mieście. Liczy @wydolni/core (daylight). */
export function DaylightCalc() {
  const [city, setCity] = useState(DEFAULT_DAYLIGHT_CITY);
  const [dateText, setDateText] = useState<string | null>(null);
  const [duration, setDuration] = useState("");
  // „Dziś” po zamontowaniu — strona statyczna nie rozjeżdża się z klientem.
  const today = useSyncExternalStore(subscribeNever, () => todayLocal(), () => null);

  const date = dateText ?? today ?? "";
  const dateValid = isIsoDate(date);
  const day = dateValid ? daylightForDay(city, date) : null;
  const minutes = numberValue(duration, 0, 24 * 60);
  const latest = day && minutes !== null ? latestStartMinutes(day, minutes) : null;
  const series = dateValid ? daylightSeries(city, date) : [];

  return (
    <CalcLayout
      inputs={
        <>
          <SelectField label={t(`${base}.cityLabel`)} value={city} options={cityOptions} onChange={setCity} />
          <CalcField
            label={t(`${base}.dateLabel`)}
            hint={t(`${base}.dateHint`)}
            value={date}
            onChange={setDateText}
            error={t(`${base}.dateError`)}
            valid={dateValid}
            inputMode="numeric"
          />
          <CalcField
            label={t(`${base}.durationLabel`)}
            hint={t(`${base}.durationHint`)}
            value={duration}
            onChange={setDuration}
            error={t(`${base}.durationError`)}
            valid={duration.trim() === "" || minutes !== null}
            inputMode="numeric"
          />
        </>
      }
      result={
        day ? (
          <div className="flex flex-col gap-4">
            <LiveAnnounce>{formatClockMinutes(day.sunset)}</LiveAnnounce>
            <ResultList
              items={[
                { label: t(`${base}.sunrise`), value: formatClockMinutes(day.sunrise) },
                { label: t(`${base}.sunset`), value: formatClockMinutes(day.sunset) },
                { label: t(`${base}.civilDusk`), value: formatClockMinutes(day.civilDusk) },
                { label: t(`${base}.dayLength`), value: formatDayLength(day.dayLengthMin) },
              ]}
            />
            {minutes !== null && duration.trim() !== "" ? (
              latest !== null ? (
                <ResultNote>{t(`${base}.latestStart`, { time: formatClockMinutes(latest), minutes: Math.round(minutes) })}</ResultNote>
              ) : (
                <ResultNote tone="warn">{t(`${base}.noFit`)}</ResultNote>
              )
            ) : null}
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[
                { label: t(`${base}.colDate`) },
                { label: t(`${base}.sunrise`), numeric: true },
                { label: t(`${base}.sunset`), numeric: true },
                { label: t(`${base}.civilDusk`), numeric: true, wideOnly: true },
              ]}
              rows={series.map((r) => [plShort(r.date), formatClockMinutes(r.sunrise), formatClockMinutes(r.sunset), formatClockMinutes(r.civilDusk)])}
            />
            <p className="text-md text-ink">
              <Link href="/poradniki/ubior-na-bieganie-zima" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {t(`${base}.guideCta`)}
              </Link>
            </p>
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
