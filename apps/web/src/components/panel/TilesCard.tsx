"use client";

import { HIDEABLE_TILES, type HideableTile } from "@wydolni/core/tile-prefs";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { saveHiddenTiles, toggleTile, useHiddenTiles } from "@/lib/hidden-tiles";

const LABELS: Record<HideableTile, string> = {
  streak: t("dashboard.tiles.streak.label"),
  kcal: t("dashboard.tiles.kcal.label"),
  weight: t("dashboard.tiles.weight.label"),
  sleep: t("dashboard.tiles.sleep.label"),
  steps: t("dashboard.tiles.steps.label"),
};

/**
 * „Kafle na Dziś”: które liczby celów pokazywać na pulpicie. Przełączniki (bez przeciągania), zapis od razu,
 * tylko na tym urządzeniu. Kafle planu (tydzień, start) zostają zawsze.
 */
export function TilesCard() {
  const hidden = useHiddenTiles();
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("dashboard.tilePrefs.title")}</SectionTitle>
      <p className="-mt-2 text-sm text-muted">{t("dashboard.tilePrefs.lead")}</p>
      <ul className="flex flex-col divide-y divide-line">
        {HIDEABLE_TILES.map((key) => {
          const shown = !hidden.includes(key);
          return (
            <li key={key}>
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-1 text-sm text-ink">
                <span>{LABELS[key]}</span>
                <input
                  type="checkbox"
                  checked={shown}
                  onChange={(e) => toggleTile(hidden, key, !e.target.checked)}
                  className="size-5 shrink-0 accent-[var(--color-accent)]"
                />
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{t("dashboard.tilePrefs.device")}</p>
        {hidden.length > 0 ? (
          <button type="button" onClick={() => saveHiddenTiles([])} className="min-h-11 shrink-0 px-2 text-sm font-medium text-accent underline">
            {t("dashboard.tilePrefs.reset")}
          </button>
        ) : null}
      </div>
    </Card>
  );
}
