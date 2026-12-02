"use client";

import { useState } from "react";
import { parseTimeOfDay } from "@wydolni/core/calculators";
import { defaultWatchPoints, parseWatchPoints, spectatorTimes } from "@wydolni/core/spectator";
import { formatDistance } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { CalcField, DistanceField, clockValue, distanceKm, type DistanceChoice, type DistanceValue } from "./fields";
import { ResultEmpty, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

const PATH = "/narzedzia/kibic-na-trasie";
const pointsText = (points: readonly number[]) => points.map((p) => formatDistance(p, 2)).join(" ");

/** „Kibic na trasie”: docelowy czas mety, godzina startu i punkty → godziny mijania przy równym tempie. Liczy @wydolni/core. */
export function SpectatorTool() {
  const base = "calc.spectator";
  const [distance, setDistance] = useState<DistanceValue>({ choice: "hm", custom: "" });
  const [time, setTime] = useState("");
  const [start, setStart] = useState("");
  const [points, setPoints] = useState("");

  useLinkState("spectator", (s) => {
    setDistance({ choice: s.distance as DistanceChoice, custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
    setStart(s.start ?? "");
    setPoints(s.points ?? "");
  });

  const km = distanceKm(distance, "km");
  const finish = clockValue(time);
  const startSeconds = start.trim() === "" ? null : parseTimeOfDay(start);
  const startValid = start.trim() === "" || startSeconds !== null;
  // pusta lista punktów = podpowiedź dla dystansu (pokazana w polu jako placeholder i użyta w tabeli)
  const suggested = km !== null ? defaultWatchPoints(km) : [];
  const parsed = km !== null ? parseWatchPoints(points, km) : null;
  const pointsKm = parsed === null ? null : points.trim() === "" ? suggested : parsed;
  const rows = km !== null && finish !== null && pointsKm !== null && startValid ? spectatorTimes({ distanceKm: km, finishSeconds: finish, pointsKm, startSeconds }) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl items-start gap-3 sm:grid-cols-2 print:hidden">
        <DistanceField label={t(`${base}.distance`)} value={distance} onChange={setDistance} />
        <CalcField label={t(`${base}.finish`)} hint={t(`${base}.finishHint`)} value={time} onChange={setTime} placeholder={t("calc.common.timePlaceholder")} error={t("calc.common.errors.time")} valid={time === "" || finish !== null} />
        <CalcField label={t(`${base}.start`)} hint={t(`${base}.startHint`)} value={start} onChange={setStart} placeholder={t(`${base}.startPlaceholder`)} error={t(`${base}.startError`)} valid={startValid} />
        <CalcField
          label={t(`${base}.points`)}
          hint={t(`${base}.pointsHint`)}
          value={points}
          onChange={setPoints}
          placeholder={pointsText(suggested)}
          error={t(`${base}.pointsError`)}
          valid={parsed !== null || km === null}
        />
      </div>
      {rows ? (
        <div className="pace-band flex max-w-xl flex-col gap-3">
          <p className="hidden text-lg font-bold print:block">
            {t(`${base}.printTitle`)}: {formatDistance(km ?? 0, 2)} {t("calc.common.km")}, {formatDuration(finish ?? 0)}
          </p>
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[
              { label: t(`${base}.colPoint`) },
              { label: t(`${base}.colElapsed`), numeric: true },
              ...(startSeconds !== null ? [{ label: t(`${base}.colClock`), numeric: true }] : []),
            ]}
            rows={rows.map((r) => [
              r.isFinish ? t(`${base}.finishRow`, { km: formatDistance(r.km, 2) }) : `${formatDistance(r.km, 2)} ${t("calc.common.km")}`,
              formatDuration(r.elapsedSeconds),
              ...(r.clock !== null ? [r.clock] : []),
            ])}
          />
          <p className="text-sm text-muted">{t(`${base}.note`)}</p>
          <PrintFooter path={PATH} />
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <Button type="button" onClick={() => window.print()}>
              {t(`${base}.print`)}
            </Button>
          </div>
          <ShareResult id="spectator" state={{ distance: distance.choice, distanceCustom: distance.custom, time, start, points }} />
        </div>
      ) : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
