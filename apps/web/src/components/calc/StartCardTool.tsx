"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { DEFAULT_FUEL_PRODUCTS } from "@wydolni/core/fueling";
import { startCard } from "@wydolni/core/start-card";
import {
  START_CARD_DISTANCES,
  START_CARD_DISTANCE_KM,
  parseStartCardState,
  serializeStartCardState,
  type StartCardDistance,
} from "@wydolni/core/start-card-url";
import { formatDistance } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { dayItemText } from "@/components/race/day-text";
import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { CalcField, LiveAnnounce, SelectField, clockValue } from "./fields";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { EmptyState } from "@/components/ui/EmptyState";

const GEL_ID = "default-gel-25";
const validClock = (text: string): boolean => /^([01]?\d|2[0-3]):[0-5]\d$/.test(text.trim());
const padClock = (text: string): string => text.trim().padStart(5, "0");

/** „Karta startu”: cel i dystans (+ godzina startu, żele) → tabela co 5 km i plan dnia do wydruku A4. Stan w URL. */
export function StartCardTool() {
  const params = useSearchParams();
  const [initial] = useState(() => parseStartCardState(params));
  const [distance, setDistance] = useState<StartCardDistance>(initial.distance);
  const [target, setTarget] = useState(initial.targetS !== null ? formatDuration(initial.targetS) : "");
  const [startTime, setStartTime] = useState(initial.startTime ?? "");
  const [fuel, setFuel] = useState(initial.fuel);
  const [message, setMessage] = useTransientState("");

  const targetS = clockValue(target);
  const timeOk = startTime.trim() === "" || validClock(startTime);
  const card =
    targetS !== null && targetS >= 600 && timeOk
      ? startCard({
          distanceKm: START_CARD_DISTANCE_KM[distance],
          targetS: Math.round(targetS),
          products: DEFAULT_FUEL_PRODUCTS,
          ...(startTime.trim() !== "" ? { startTime: padClock(startTime) } : {}),
          ...(fuel ? { fuel: { productIds: [GEL_ID] } } : {}),
        })
      : null;

  const href = () =>
    `${window.location.pathname}${serializeStartCardState({
      distance,
      targetS: targetS !== null ? Math.round(targetS) : null,
      startTime: startTime.trim() !== "" && validClock(startTime) ? padClock(startTime) : null,
      fuel,
    })}`;
  const syncUrl = () => window.history.replaceState(null, "", href());

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href()}`);
      setMessage(t("calc.startCard.linkCopied"));
    } catch {
      setMessage(t("calc.startCard.copyFailed"));
    }
  };

  return (
    <div className="flex flex-col gap-6" onBlur={syncUrl}>
      <div className="grid gap-3 sm:grid-cols-3 print:hidden">
        <SelectField
          label={t("calc.startCard.distance")}
          value={distance}
          options={START_CARD_DISTANCES.map((d) => ({ value: d, label: t(`calc.distances.${d}`) }))}
          onChange={setDistance}
        />
        <CalcField
          label={t("calc.startCard.goal")}
          value={target}
          onChange={setTarget}
          placeholder={t("calc.startCard.goalHint")}
          error={t("calc.startCard.errorGoal")}
          valid={targetS !== null && targetS >= 600}
        />
        <CalcField
          label={t("calc.startCard.startTime")}
          hint={t("calc.startCard.startTimeHint")}
          value={startTime}
          onChange={setStartTime}
          placeholder={t("common.placeholderClockPadded")}
          error={t("calc.startCard.errorStartTime")}
          valid={timeOk}
        />
      </div>
      <label className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 text-md text-ink print:hidden">
        <input type="checkbox" checked={fuel} onChange={(e) => { setFuel(e.target.checked); }} onBlur={syncUrl} className="size-5" />
        {t("calc.startCard.fuel")}
      </label>

      <LiveAnnounce>
        {card
          ? t("calc.startCard.summary", { pace: formatPace(card.paceSecPerKm), limit: formatPace(card.firstKmLimit) })
          : t("calc.startCard.empty")}
      </LiveAnnounce>

      {card ? (
        <div className="pace-band flex flex-col gap-4">
          <p className="hidden text-lg font-bold print:block">
            {t("calc.startCard.printTitle")}: {t(`calc.distances.${distance}`)}, {formatDuration(card.targetS)}
          </p>
          <p className="text-md text-ink">
            {t("calc.startCard.summary", { pace: formatPace(card.paceSecPerKm), limit: formatPace(card.firstKmLimit) })}
          </p>
          <ScrollRegion label={t("calc.startCard.tableLabel")}>
            <table className="w-full border-collapse text-md">
              <caption className="sr-only">{t("calc.startCard.tableLabel")}</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">{t("calc.startCard.colKm")}</th>
                  <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t("calc.startCard.colTime")}</th>
                  <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t("calc.startCard.colPace")}</th>
                  {card.fuel ? <th scope="col" className="px-2 py-2 text-left text-sm font-medium text-muted">{t("calc.startCard.colFuel")}</th> : null}
                </tr>
              </thead>
              <tbody>
                {card.rows.map((r) => (
                  <tr key={r.km} className="border-b border-line last:border-b-0">
                    <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">
                      {r.isFinish ? t("calc.startCard.finish") : `${formatDistance(r.km, 2)} ${t("calc.common.km")}`}
                    </th>
                    <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatDuration(r.cumulativeS)}</td>
                    <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatPace(r.paceSecPerKm)}</td>
                    {card.fuel ? (
                      <td className="px-2 py-2 text-left text-ink">
                        {r.intakes.length > 0 ? t("calc.startCard.gels", { n: r.intakes.length }) : "—"}
                        {r.aidStation ? ` · ${t("calc.startCard.aid")}` : ""}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
          {card.day ? (
            <section aria-label={t("races.day.title")} className="flex flex-col gap-1">
              <SectionTitle size="lg">{t("races.day.title")}</SectionTitle>
              <ol className="flex flex-col">
                {card.day.map((item) => (
                  <li key={`${item.kind}-${item.offsetMin}`} className="flex gap-3 border-b border-line py-1 last:border-0">
                    <span className="w-28 shrink-0 font-numeric font-semibold text-ink">
                      {item.time}
                      {item.dayOffset < 0 ? ` (${t("races.day.dayBefore")})` : ""}
                    </span>
                    <span className="text-md text-ink">{dayItemText(item)}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          <p className="text-sm text-muted">{card.disclaimer}</p>
          <PrintFooter path="/narzedzia/karta-startu" />
          <Link href="/narzedzia/torba-startowa" className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-accent underline underline-offset-2 print:hidden">
            {t("calc.startCard.bagLink")}
          </Link>
        </div>
      ) : (
        <div className="print:hidden">
          <EmptyState icon="calculators" text={t("calc.startCard.empty")} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button type="button" onClick={() => window.print()} disabled={!card}>{t("calc.startCard.print")}</Button>
        <Button type="button" variant="secondary" onClick={share} disabled={!card}>{t("calc.startCard.share")}</Button>
        <span role="status" className="text-sm text-muted">{message}</span>
      </div>
    </div>
  );
}
