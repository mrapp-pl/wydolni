"use client";

import Link from "next/link";
import { useState } from "react";
import { DEVICE_SOURCES, IMPORT_DEVICES, type ImportDevice, type ImportSource } from "@wydolni/core/import-picker";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { FilterChip } from "@/components/ui/FilterChip";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { PILL_LINK } from "@/components/ui/pill-link";

/**
 * "Czym mierzysz?" on Połączenia (#2190): one tap shows the steps for that device and buttons to the right import. The
 * device → source table is in core (shared with the phone); here each source is a card on this page (heading id) or
 * the import on another screen.
 */
type Target = { card: string } | { href: string };

const SOURCE_TARGET: Readonly<Record<ImportSource, Target>> = {
  activityFiles: { href: "/app/dziennik" },
  garminExport: { card: "garmin-import-title" },
  appleExport: { card: "apple-import-title" },
  fitbitExport: { card: "fitbit-import-title" },
  bodyCsv: { card: "wellness-csv-title" },
  foodCsv: { href: "/app/zywienie" },
};

export const importTarget = (source: ImportSource): Target => SOURCE_TARGET[source];

const HIGHLIGHT = ["outline", "outline-2", "outline-offset-2", "outline-accent"];

/**
 * Scrolls to the card that owns the heading, moves focus to the heading and outlines the card for two seconds. Before the
 * health-data consent the import cards are not there yet: then it leads to the consent card in their place.
 */
function showCard(headingId: string): void {
  const heading = document.getElementById(headingId) ?? document.querySelector<HTMLElement>("#health-imports h2");
  if (!heading) return;
  const card = heading.closest("section") ?? heading;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  card.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  heading.focus({ preventScroll: true });
  card.classList.add(...HIGHLIGHT);
  window.setTimeout(() => card.classList.remove(...HIGHLIGHT), 2000);
}

const STEPS_ID = "import-picker-steps";

export function ImportPicker() {
  const [device, setDevice] = useState<ImportDevice | null>(null);
  return (
    <Card className="flex flex-col gap-3" aria-labelledby="import-picker-title">
      <SectionTitle size="lg" id="import-picker-title" note={t("settings.connections.picker.lead")}>
        {t("settings.connections.picker.title")}
      </SectionTitle>
      <ul className="flex flex-wrap gap-2">
        {IMPORT_DEVICES.map((d) => (
          <li key={d}>
            <FilterChip pressed={device === d} aria-controls={STEPS_ID} onClick={() => setDevice(d)}>
              {t(`settings.connections.picker.devices.${d}`)}
            </FilterChip>
          </li>
        ))}
      </ul>
      <div id={STEPS_ID} aria-live="polite" className="flex flex-col gap-3">
        {device ? (
          <>
            <ol className="flex max-w-prose list-decimal flex-col gap-1 pl-5 text-md text-ink">
              {t(`settings.connections.picker.steps.${device}`)
                .split("\n")
                .map((step) => (
                  <li key={step}>{step}</li>
                ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              {DEVICE_SOURCES[device].map((source) => {
                const target = importTarget(source);
                const label = t(`settings.connections.picker.open.${source}`);
                return "href" in target ? (
                  <Link key={source} href={target.href} className={PILL_LINK}>
                    {label}
                  </Link>
                ) : (
                  <button key={source} type="button" onClick={() => showCard(target.card)} className={PILL_LINK}>
                    {label}
                  </button>
                );
              })}
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}
