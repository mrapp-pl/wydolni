// "Your form may have changed": suggests a new T10K from the best effort of this activity (same core thresholds as the web card).
// No card without a suggestion, without a profile, for Strava data or after "Not now". The profile changes only on "Update".

import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { athleteZones } from "@wydolni/core/athlete";
import { todayLocal } from "@wydolni/core/calendar";
import { fitnessEfforts, suggestFitnessUpdate } from "@wydolni/core/fitness-update";
import { attempt } from "@wydolni/data/attempt";
import { applyFitnessSuggestion } from "@wydolni/data/fitness-update";
import { athleteInputFromZones, createProfileRepo, type ZonesRow } from "@wydolni/data/profile";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { store } from "@/lib/data";

const profile = createProfileRepo(store);
const dismissKey = (activityId: string) => `wydolni:fitness-update-dismissed:${activityId}`;

interface Props {
  activityId: string;
  source: string;
  sport: string;
  /** effort rating of the activity, null = not rated */
  rpe: number | null;
  localDate: string;
  samples: readonly ActivitySample[] | undefined;
}

export function FitnessUpdateCard({ activityId, source, sport, rpe, localDate, samples }: Props) {
  const [current, setCurrent] = useState<ZonesRow | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (source === "strava") return;
    let alive = true;
    void (async () => {
      const row = await attempt(() => profile.current(todayLocal()));
      const flag = await attempt(() => store.getItem(dismissKey(activityId)));
      if (!alive || !row.ok || row.value === null) return;
      setDismissed(flag.ok && flag.value === "1");
      setCurrent(row.value);
    })();
    return () => {
      alive = false;
    };
  }, [activityId, source]);

  const suggestion = useMemo(() => {
    if (source === "strava" || !samples?.length || !current) return null;
    const t10k = athleteZones(athleteInputFromZones(current) ?? {}).t10k;
    if (t10k === null) return null;
    return suggestFitnessUpdate(
      fitnessEfforts({ sport, date: localDate, samples, rpe, lthr: current.lthr, hrMax: current.hr_max }),
      { t10kSPerKm: t10k },
    );
  }, [source, sport, rpe, samples, current, localDate]);

  if (done) {
    return (
      <Card>
        <AppText variant="title" accessibilityRole="header">
          {t("journal.fitness.title")}
        </AppText>
        <AppText accessibilityLiveRegion="polite">{t("journal.fitness.saved")}</AppText>
      </Card>
    );
  }
  if (!suggestion || !current || dismissed) return null;

  async function accept() {
    if (!suggestion || !current) return;
    setBusy(true);
    setFailed(false);
    const saved = await attempt(() => applyFitnessSuggestion(profile, current, suggestion, todayLocal(), t("journal.fitness.saveNote", { date: suggestion.basis.date })));
    setBusy(false);
    if (saved.ok) setDone(true);
    else setFailed(true);
  }

  function dismiss() {
    void attempt(() => store.setItem(dismissKey(activityId), "1"));
    setDismissed(true);
  }

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("journal.fitness.title")}
      </AppText>
      <AppText>
        {suggestion.reason} {t(suggestion.direction === "faster" ? "journal.fitness.fasterLead" : "journal.fitness.slowerLead")}
      </AppText>
      <AppText variant="caption" tone="muted">
        {t("journal.fitness.note")}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.md }}>
        <Button label={t("journal.fitness.accept")} disabled={busy} onPress={() => void accept()} />
        <Button label={t("journal.fitness.dismiss")} variant="secondary" onPress={dismiss} />
      </View>
      {failed ? <ErrorText variant="caption">{t("common.saveError")}</ErrorText> : null}
    </Card>
  );
}
