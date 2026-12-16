"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEVICE_SOURCES, IMPORT_DEVICES, isImportDevice, type ImportDevice, type ImportSource } from "@wydolni/core/import-picker";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { PILL_LINK } from "@/components/ui/pill-link";

/**
 * "Czym mierzysz?" on Połączenia (#2190): one tap shows where your data comes in. The device → source table is in core
 * (shared with the phone); here each source maps to a card on this page (heading id: scroll + focus + short highlight)
 * or to the import on another screen.
 */
export { IMPORT_DEVICES, type ImportDevice };

type Target = { card: string } | { href: string; label: "openJournal" | "openFood" };

const SOURCE_TARGET: Readonly<Record<ImportSource, Target>> = {
  garminExport: { card: "garmin-import-title" },
  appleExport: { card: "apple-import-title" },
  activityFiles: { href: "/app/dziennik", label: "openJournal" },
  bodyCsv: { card: "wellness-csv-title" },
  foodCsv: { href: "/app/zywienie", label: "openFood" },
};

/** Device → where its import lives on the web panel. */
export function importTargets(device: ImportDevice): Target[] {
  return DEVICE_SOURCES[device].map((source) => SOURCE_TARGET[source]);
}

const KEY = "wydolni:connectionsDevice";

function readSaved(): ImportDevice | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return isImportDevice(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Scrolls to the card that owns the heading, moves focus to the heading and outlines the card for two seconds. */
export function showCard(headingId: string): void {
  const heading = document.getElementById(headingId);
  if (!heading) return;
  const card = heading.closest("section") ?? heading;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  card.scrollIntoView({ behavior: "smooth", block: "start" });
  heading.focus({ preventScroll: true });
  card.classList.add("outline", "outline-2", "outline-offset-2", "outline-accent");
  window.setTimeout(() => card.classList.remove("outline", "outline-2", "outline-offset-2", "outline-accent"), 2000);
}

export function ImportPicker() {
  // Remembered on this device only (a UI preference, cleared by "Usuń wszystkie dane" with the `wydolni:` prefix).
  // Read after mount (not in the initial state) so the server HTML and the first client render match.
  const [device, setDevice] = useState<ImportDevice | null>(null);
  useEffect(() => {
    const saved = readSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a device preference after hydration
    if (saved) setDevice(saved);
  }, []);
  const pick = (d: ImportDevice) => {
    setDevice(d);
    try {
      window.localStorage.setItem(KEY, d);
    } catch {
      /* private mode: the choice lasts until reload */
    }
    const first = importTargets(d).find((x): x is { card: string } => "card" in x);
    if (first) showCard(first.card);
  };
  return (
    <Card className="flex flex-col gap-3" aria-labelledby="import-picker-title">
      <SectionTitle id="import-picker-title" note={t("settings.connections.picker.lead")}>
        {t("settings.connections.picker.title")}
      </SectionTitle>
      <ul className="flex flex-wrap gap-2">
        {IMPORT_DEVICES.map((d) => {
          const card = importTargets(d).find((x): x is { card: string } => "card" in x);
          return (
            <li key={d}>
              <button
                type="button"
                aria-pressed={device === d}
                aria-controls={card?.card}
                onClick={() => pick(d)}
                className={`${PILL_LINK} aria-pressed:bg-ink aria-pressed:text-surface`}
              >
                {t(`settings.connections.picker.devices.${d}`)}
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite" className="flex flex-col gap-2">
        {device ? (
          <>
            <p className="max-w-prose text-md text-ink">{t(`settings.connections.picker.hints.${device}`)}</p>
            <div className="flex flex-wrap gap-2">
              {importTargets(device).map((target) =>
                "href" in target ? (
                  <Link key={target.href} href={target.href} className={PILL_LINK}>
                    {t(`settings.connections.picker.${target.label}`)}
                  </Link>
                ) : (
                  <button key={target.card} type="button" onClick={() => showCard(target.card)} className={PILL_LINK}>
                    {t("settings.connections.picker.showCard")}
                  </button>
                ),
              )}
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}
