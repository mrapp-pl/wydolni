"use client";

import { useMemo, useState } from "react";
import { prepareSamples, summarizeActivity, type ActivitySample, type ActivitySport } from "@wydolni/core/activity-model";
import { trimActivity } from "@wydolni/core/activity-trim";
import { activityToGpx, canExportGpx, gpxFileName } from "@wydolni/core/activity-gpx-export";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { downloadBlob } from "@/lib/download";
import { formatDuration, formatKm, formatPace } from "./format";

export interface TrimCardProps {
  title: string | null;
  sport: ActivitySport;
  startedAt: string;
  localDate: string;
  source: string;
  samples: readonly ActivitySample[] | undefined;
}

/**
 * „Przytnij trening”: wybór fragmentu po dystansie (dwa suwaki), podsumowanie liczone od nowa przez
 * `trimActivity` z core i pobranie wyniku jako GPX. Nic nie jest zapisywane ani wysyłane; oryginał bez zmian.
 */
export function TrimCard({ title, sport, startedAt, localDate, source, samples }: TrimCardProps) {
  const totalM = useMemo(() => {
    if (!samples?.length) return 0;
    const prepared = prepareSamples([...samples]);
    return Math.floor(prepared[prepared.length - 1]?.d ?? 0);
  }, [samples]);
  const [startM, setStartM] = useState(0);
  const [endM, setEndM] = useState<number | null>(null);
  const end = Math.min(endM ?? totalM, totalM);

  const trimmed = useMemo(() => {
    if (!samples?.length || totalM < 100) return null;
    return trimActivity({ format: "gpx", sport, title, startedAt, samples: [...samples], laps: [], device: {} }, startM, end);
  }, [samples, totalM, sport, title, startedAt, startM, end]);

  if (source === "strava" || !samples || !canExportGpx(samples) || totalM < 100) return null;
  const totals = trimmed?.ok ? summarizeActivity(trimmed.activity) : null;
  const step = totalM > 5000 ? 50 : 10;

  return (
    <Card className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-ink">{t("journal.detail.trim.title")}</h2>
        <p className="text-sm text-muted">{t("journal.detail.trim.note")}</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm text-ink">
          {t("journal.detail.trim.from")}: <span className="font-numeric">{formatKm(startM)}</span>
          <input type="range" min={0} max={totalM} step={step} value={startM} onChange={(e) => setStartM(Number(e.currentTarget.value))} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-ink">
          {t("journal.detail.trim.to")}: <span className="font-numeric">{formatKm(end)}</span>
          <input type="range" min={0} max={totalM} step={step} value={end} onChange={(e) => setEndM(Number(e.currentTarget.value))} />
        </label>
      </div>
      {trimmed && !trimmed.ok ? (
        <p role="alert" className="text-sm text-bad">
          {t(trimmed.error === "RANGE" ? "journal.detail.trim.errRange" : "journal.detail.trim.errFew")}
        </p>
      ) : null}
      {totals && totals.distanceM && totals.durationS && totals.avgPaceSPerKm ? (
        <p className="text-sm text-muted" aria-live="polite">
          {t("journal.detail.trim.result", {
            distance: formatKm(totals.distanceM),
            duration: formatDuration(totals.durationS),
            pace: formatPace(totals.avgPaceSPerKm),
          })}
        </p>
      ) : null}
      <div>
        <Button
          variant="secondary"
          disabled={!trimmed?.ok}
          onClick={() => {
            if (!trimmed?.ok) return;
            const a = trimmed.activity;
            downloadBlob(
              new Blob([activityToGpx({ title: a.title, sport: a.sport, startedAt: a.startedAt, samples: a.samples })], { type: "application/gpx+xml;charset=utf-8" }),
              gpxFileName(localDate, `${title ?? ""} przyciety`),
            );
          }}
        >
          {t("journal.detail.trim.download")}
        </Button>
      </div>
    </Card>
  );
}
