// "Trim activity" on the phone (parity with the web `TrimCard`): pick a distance window with two steppers, the summary is
// recomputed by core `trimActivity`, the result is shared as GPX. Nothing is saved or sent; the original stays untouched.

import { useMemo, useState } from "react";
import { View } from "react-native";
import { prepareSamples, summarizeActivity, type ActivitySample, type ActivitySport } from "@wydolni/core/activity-model";
import { trimActivity } from "@wydolni/core/activity-trim";
import { canExportGpx } from "@wydolni/core/activity-gpx-export";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { PortionStepper } from "@/components/ui/PortionStepper";
import { formatDuration, formatKm, formatPace } from "./format";
import { shareActivityGpx } from "./exportGpx";

export interface TrimCardProps {
  title: string | null;
  sport: ActivitySport;
  startedAt: string;
  localDate: string;
  source: string;
  samples: readonly ActivitySample[] | undefined;
}

export function TrimCard({ title, sport, startedAt, localDate, source, samples }: TrimCardProps) {
  const totalM = useMemo(() => {
    if (!samples?.length) return 0;
    const prepared = prepareSamples([...samples]);
    return Math.floor(prepared[prepared.length - 1]?.d ?? 0);
  }, [samples]);
  const [startM, setStartM] = useState(0);
  const [endM, setEndM] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const end = Math.min(endM ?? totalM, totalM);
  const step = totalM > 5000 ? 50 : 10;

  const trimmed = useMemo(() => {
    if (!samples?.length || totalM < 100) return null;
    return trimActivity({ format: "gpx", sport, title, startedAt, samples: [...samples], laps: [], device: {} }, startM, end);
  }, [samples, totalM, sport, title, startedAt, startM, end]);

  if (source === "strava" || !samples || !canExportGpx(samples) || totalM < 100) return null;
  const totals = trimmed?.ok ? summarizeActivity(trimmed.activity) : null;
  const km = (m: number) => `${formatKm(m)} km`;

  async function share() {
    if (!trimmed?.ok) return;
    setMessage(null);
    const a = trimmed.activity;
    const result = await shareActivityGpx({ title: a.title, sport: a.sport, startedAt: a.startedAt, samples: a.samples }, localDate);
    if (result.kind === "error") setMessage(t("journal.detail.exportGpxError"));
    else if (result.kind === "unavailable") setMessage(t("journal.detail.exportGpxUnavailable"));
  }

  return (
    <Card>
      <View style={{ gap: space.md }}>
        <View style={{ gap: space.xs }}>
          <AppText variant="title" accessibilityRole="header">
            {t("journal.detail.trim.title")}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t("journal.detail.trim.note")}
          </AppText>
        </View>
        <PortionStepper
          label={t("journal.detail.trim.from")}
          value={startM}
          min={0}
          max={Math.max(0, end - step)}
          step={step}
          unit="m"
          formatValue={km}
          decreaseLabel={t("journal.detail.trim.fromLess")}
          increaseLabel={t("journal.detail.trim.fromMore")}
          onChange={(v) => setStartM(Math.min(v, Math.max(0, end - step)))}
        />
        <PortionStepper
          label={t("journal.detail.trim.to")}
          value={end}
          min={Math.min(totalM, startM + step)}
          max={totalM}
          step={step}
          unit="m"
          formatValue={km}
          decreaseLabel={t("journal.detail.trim.toLess")}
          increaseLabel={t("journal.detail.trim.toMore")}
          onChange={(v) => setEndM(Math.max(v, Math.min(totalM, startM + step)))}
        />
        {trimmed && !trimmed.ok ? (
          <ErrorText variant="caption">{t(trimmed.error === "RANGE" ? "journal.detail.trim.errRange" : "journal.detail.trim.errFew")}</ErrorText>
        ) : null}
        {totals && totals.distanceM && totals.durationS && totals.avgPaceSPerKm ? (
          <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
            {t("journal.detail.trim.result", {
              distance: formatKm(totals.distanceM),
              duration: formatDuration(totals.durationS),
              pace: formatPace(totals.avgPaceSPerKm),
            })}
          </AppText>
        ) : null}
        {message ? <ErrorText variant="caption">{message}</ErrorText> : null}
        <Button label={t("journal.detail.trim.share")} variant="secondary" disabled={!trimmed?.ok} onPress={() => void share()} />
      </View>
    </Card>
  );
}
