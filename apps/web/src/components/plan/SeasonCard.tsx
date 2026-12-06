import { startOfWeek } from "@wydolni/core/calendar";
import { seasonLoad, seasonWarnings } from "@wydolni/core/season";
import type { RaceRow } from "@wydolni/data/races";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { dayMonth } from "./format";
import { SectionTitle } from "./ui";
import { Notice } from "@/components/ui/Notice";

/** Plan sezonu A/B/C (#661): jak starty zmieniają objętość tygodni. Tylko podpowiedź; widoczna od dwóch przyszłych startów. */
export function SeasonCard({ races, today }: { races: readonly RaceRow[]; today: string }) {
  if (races.length < 2) return null;
  const seasonRaces = races.map((r) => ({ id: r.id, date: r.race_date, priority: r.priority }));
  const byId = new Map(races.map((r) => [r.id, r]));
  const monday = startOfWeek(today);
  const weeks = seasonLoad(seasonRaces).filter((w) => w.weekStart >= monday);
  const warnings = seasonWarnings(seasonRaces);
  if (weeks.length === 0 && warnings.length === 0) return null;
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.season.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("races.season.lead")}</p>
      {warnings.map((w) => (
        <Notice key={w.raceIds.join("-")} tone="warn">{t("races.season.closeA", { first: byId.get(w.raceIds[0])?.name ?? "", second: byId.get(w.raceIds[1])?.name ?? "" })}</Notice>
      ))}
      <ul className="flex flex-col gap-2">
        {weeks.map((w) => (
          <li key={w.weekStart} className="rounded-control border border-line px-3 py-2 text-md text-ink">
            {t("races.season.row", {
              week: t("races.season.week", { date: dayMonth(w.weekStart) }),
              percent: Math.round(w.factor * 100),
              reason: t(`races.season.reason.${w.reason}` as MessageKey),
              race: byId.get(w.raceId)?.name ?? "",
            })}
          </li>
        ))}
      </ul>
    </Card>
  );
}
