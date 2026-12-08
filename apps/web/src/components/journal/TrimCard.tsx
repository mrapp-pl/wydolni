"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useMemo, useState } from "react";
import { prepareSamples, summarizeActivity, type ActivitySample, type ActivitySport } from "@wydolni/core/activity-model";
import { trimActivity } from "@wydolni/core/activity-trim";
import { activityToGpx, canExportGpx, gpxFileName } from "@wydolni/core/activity-gpx-export";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PortionSlider } from "@/components/ui/PortionSlider";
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
      <SectionTitle size="lg" note={t("journal.detail.trim.note")}>{t("journal.detail.trim.title")}</SectionTitle>
      <div className="grid gap-4 sm:grid-cols-2">
        <PortionSlider
          label={t("journal.detail.trim.from")}
          value={startM}
          min={0}
          max={Math.max(0, end - step)}
          step={step}
          unit="km"
          formatValue={(v) => `${formatKm(v)} km`}
          decreaseLabel={t("journal.detail.trim.fromLess")}
          increaseLabel={t("journal.detail.trim.fromMore")}
          onChange={(v) => setStartM(Math.min(v, Math.max(0, end - step)))}
        />
        <PortionSlider
          label={t("journal.detail.trim.to")}
          value={end}
          min={Math.min(totalM, startM + step)}
          max={totalM}
          step={step}
          unit="km"
          formatValue={(v) => `${formatKm(v)} km`}
          decreaseLabel={t("journal.detail.trim.toLess")}
          increaseLabel={t("journal.detail.trim.toMore")}
          onChange={(v) => setEndM(Math.max(v, Math.min(totalM, startM + step)))}
        />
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
