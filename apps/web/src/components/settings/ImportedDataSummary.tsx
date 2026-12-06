"use client";

import { useEffect, useMemo, useState } from "react";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { summarizeImportSources, type ImportSourceSummary } from "@wydolni/core/import-sources";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { getStore } from "@/lib/data";

const p = "settings.connections.imported";

/** What came from where: per source, last import date and counts. Own data on this device, derived from the existing `source` field. */
export function ImportedDataSummary() {
  const store = useMemo(() => getStore(), []);
  const [rows, setRows] = useState<ImportSourceSummary[] | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const [wellness, activities] = await Promise.all([createWellnessRepo(store).range("0000-01-01", "9999-12-31"), createActivitiesRepo(store).list()]);
      if (live) setRows(summarizeImportSources(wellness, activities));
    })().catch(() => {
      if (live) setRows([]);
    });
    return () => {
      live = false;
    };
  }, [store]);

  if (rows === null) return null;
  return (
    <Card>
      <section aria-labelledby="imported-title" className="flex flex-col gap-3">
        <h2 id="imported-title" className="text-md font-semibold text-ink">{t(`${p}.title` as MessageKey)}</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">{t(`${p}.empty` as MessageKey)}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((r) => (
              <li key={r.source} className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-ink">{t(`${p}.source.${r.source}` as MessageKey)}</span>
                <span className="text-sm text-muted">{t(`${p}.last` as MessageKey, { date: warsawLocalDate(r.lastImportAt) })}</span>
                <span className="text-sm text-muted">
                  {t(`${p}.counts` as MessageKey, { workouts: r.workouts, sleep: r.sleepNights, rhr: r.restingHr, hrv: r.hrv, weight: r.weight })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
