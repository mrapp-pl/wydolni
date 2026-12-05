"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { CatalogRace } from "@wydolni/core/race-catalog";
import { filterRaceIds, RACE_DISTANCE_FILTERS, type RaceDistanceFilterKm } from "@wydolni/core/race-filter";
import { createScopedT, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

type FilterRace = Pick<CatalogRace, "id" | "name" | "city" | "distancesKm">;

/**
 * Quick filter (text + distance chip) for the /starty list (#850). The server renders the full list (no-JS fallback,
 * print sheet and SEO output stay unchanged); this component only toggles `hidden` on `[data-race-id]` items and on
 * month sections (`[data-race-month]`) that end up empty. The result count is announced politely.
 */
export function RaceFilter({ races, messages }: { races: readonly FilterRace[]; messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [km, setKm] = useState<RaceDistanceFilterKm | null>(null);
  const active = query.trim() !== "" || km !== null;
  const matching = useMemo(() => new Set(filterRaceIds(races, query, km)), [races, query, km]);
  const noMatch = active && matching.size === 0;

  useEffect(() => {
    document.querySelectorAll<HTMLElement>("[data-race-id]").forEach((el) => {
      el.hidden = !matching.has(el.dataset.raceId ?? "");
    });
    document.querySelectorAll<HTMLElement>("[data-race-month]").forEach((section) => {
      section.hidden = section.querySelectorAll("[data-race-id]:not([hidden])").length === 0;
    });
  }, [matching]);

  const clear = () => {
    setQuery("");
    setKm(null);
  };

  return (
    <div className="flex max-w-prose flex-col gap-3 print:hidden">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {t("starty.filter.label")}
        </label>
        <input
          id={inputId}
          type="search"
          enterKeyHint="search"
          value={query}
          maxLength={80}
          autoComplete="off"
          placeholder={t("starty.filter.placeholder")}
          onChange={(e) => setQuery(e.target.value)}
          className="min-h-11 rounded-md border border-line bg-surface px-3 text-md text-ink"
        />
      </div>
      <div role="group" aria-label={t("starty.filter.distanceGroup")} className="flex flex-wrap gap-2">
        <Button variant={km === null ? "primary" : "secondary"} aria-pressed={km === null} onClick={() => setKm(null)}>
          {t("starty.filter.distanceAny")}
        </Button>
        {RACE_DISTANCE_FILTERS.map((f) => (
          <Button key={f.km} variant={km === f.km ? "primary" : "secondary"} aria-pressed={km === f.km} onClick={() => setKm(km === f.km ? null : f.km)}>
            {t("starty.filter.distance", { km: String(f.km) })}
          </Button>
        ))}
      </div>
      <p role="status" aria-live="polite" className={noMatch ? "sr-only" : "min-h-5 text-sm text-muted"}>
        {active ? (noMatch ? t("starty.filter.empty") : t("starty.filter.count", { shown: String(matching.size), total: String(races.length) })) : ""}
      </p>
      {noMatch ? (
        <EmptyState
          icon="search"
          text={t("starty.filter.empty")}
          action={
            <Button variant="secondary" onClick={clear}>
              {t("starty.filter.clear")}
            </Button>
          }
        />
      ) : null}
    </div>
  );
}
