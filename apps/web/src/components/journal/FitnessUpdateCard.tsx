"use client";

import { useEffect, useMemo, useState } from "react";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { athleteZones } from "@wydolni/core/athlete";
import { todayLocal } from "@wydolni/core/calendar";
import { bestEfforts } from "@wydolni/core/best-efforts";
import { suggestFitnessUpdate, type FitnessUpdateSuggestion } from "@wydolni/core/fitness-update";
import { athleteInputFromZones, type ProfileRepo, type ZonesRow } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useSave } from "@/components/ui/useSave";

const dismissKey = (activityId: string) => `wydolni:fitness-update-dismissed:${activityId}`;

function readDismissed(activityId: string): boolean {
  try {
    return window.localStorage.getItem(dismissKey(activityId)) === "1";
  } catch {
    return false;
  }
}

function writeDismissed(activityId: string) {
  try {
    window.localStorage.setItem(dismissKey(activityId), "1");
  } catch {
    // brak magazynu (tryb prywatny): „Nie teraz” działa do końca wizyty
  }
}

/** Nowa wersja stref = poprzednia z podmienionym T10K; tętno i dane z badania zostają bez zmian. */
export async function applyFitnessSuggestion(
  repo: Pick<ProfileRepo, "addVersion">,
  current: ZonesRow,
  suggestion: FitnessUpdateSuggestion,
  today: string,
) {
  const base = athleteInputFromZones(current);
  const basis = { kind: "10k" as const, timeSeconds: Math.round(suggestion.suggestedT10kSPerKm * 10) };
  const zones = athleteZones({ ...base, basis, t10k: null });
  return repo.addVersion({
    validFrom: today,
    source: current.lt1_hr && current.lt2_hr ? "lab_test" : "field_test",
    hrMax: current.hr_max,
    hrRest: current.hr_rest,
    lthr: current.lthr,
    lt1Hr: current.lt1_hr,
    lt2Hr: current.lt2_hr,
    lt1PaceSecPerKm: current.lt1_pace_s_per_km,
    lt2PaceSecPerKm: current.lt2_pace_s_per_km,
    paceZones: { basis, t10k: zones.t10k },
    hrZones: zones.hr,
    note: t("journal.fitness.saveNote", { date: suggestion.basis.date }),
  });
}

/**
 * „Twoja forma mogła się zmienić”: propozycja nowego T10K z najlepszego wysiłku w tej aktywności.
 * Bez karty, gdy brak propozycji, brak profilu, dane są ze Stravy albo użytkownik odrzucił propozycję.
 * Profil zmienia się wyłącznie po kliknięciu „Zaktualizuj”.
 */
export function FitnessUpdateCard({
  activityId,
  source,
  localDate,
  samples,
  profile,
}: {
  activityId: string;
  source: string;
  localDate: string;
  samples: readonly ActivitySample[] | undefined;
  profile: Pick<ProfileRepo, "current" | "addVersion">;
}) {
  const [current, setCurrent] = useState<ZonesRow | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [done, setDone] = useState(false);
  const save = useSave();

  useEffect(() => {
    if (source === "strava") return;
    let alive = true;
    void profile.current(todayLocal()).then(
      (row) => {
        if (!alive) return;
        setDismissed(readDismissed(activityId));
        setCurrent(row);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [profile, activityId, source]);

  const suggestion = useMemo(() => {
    if (source === "strava" || !samples?.length || !current) return null;
    const t10k = athleteZones(athleteInputFromZones(current) ?? {}).t10k;
    if (t10k === null) return null;
    return suggestFitnessUpdate(
      bestEfforts(samples).map((effort) => ({ effort, date: localDate })),
      { t10kSPerKm: t10k },
    );
  }, [source, samples, current, localDate]);

  if (done) {
    return (
      <Card className="flex flex-col gap-1" role="status">
        <h2 className="text-lg font-semibold text-ink">{t("journal.fitness.title")}</h2>
        <p className="text-md text-ink">{t("journal.fitness.saved")}</p>
      </Card>
    );
  }
  if (!suggestion || !current || dismissed) return null;

  async function accept() {
    const ok = await save.run(() => applyFitnessSuggestion(profile, current!, suggestion!, todayLocal()));
    if (ok) setDone(true);
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-ink">{t("journal.fitness.title")}</h2>
      <p className="max-w-prose text-md text-ink">
        {suggestion.reason} {t(suggestion.direction === "faster" ? "journal.fitness.fasterLead" : "journal.fitness.slowerLead")}
      </p>
      <p className="max-w-prose text-sm text-muted">{t("journal.fitness.note")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void accept()} disabled={save.busy}>
          {t("journal.fitness.accept")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            writeDismissed(activityId);
            setDismissed(true);
          }}
        >
          {t("journal.fitness.dismiss")}
        </Button>
        {save.error ? (
          <p role="alert" className="text-sm text-bad">
            {t("common.saveError")}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
