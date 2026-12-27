"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useEffect, useMemo, useState } from "react";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { formatDayLabel } from "@wydolni/core/calendar";
import { importCounts, importFreshness, summarizeImportSources, type ImportSourceSummary } from "@wydolni/core/import-sources";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { TextButton } from "@/components/ui/StepButton";
import { getStore } from "@/lib/data";

const p = "settings.connections.imported";

/** What came from where: per source, last import date and counts. Own data on this device, derived from the existing `source` field. */
export function ImportedDataSummary() {
  const store = useMemo(() => getStore(), []);
  const [rows, setRows] = useState<ImportSourceSummary[] | null>(null);
  const [dismissed, setDismissed] = useState(false);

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
  const stale = dismissed ? [] : importFreshness(rows, new Date().toISOString()).filter((f) => f.status === "stale");
  return (
    <Card>
      <section aria-labelledby="imported-title" className="flex flex-col gap-3">
        <SectionTitle id="imported-title">{t(`${p}.title` as MessageKey)}</SectionTitle>
        {stale.length > 0 && (
          <div role="status" className="flex flex-col gap-2 rounded-control border border-line p-3">
            {stale.map((f) => (
              <p key={f.source} className="text-sm text-ink">
                {t(`${p}.stale` as MessageKey, { source: t(`${p}.source.${f.source}` as MessageKey), days: f.daysAgo ?? 0 })}
              </p>
            ))}
            <div className="flex flex-wrap gap-x-4 text-sm">
              <a href="#garmin-import-title" className="inline-flex min-h-10 items-center pointer-coarse:min-h-11 font-semibold text-ink underline">{t(`${p}.staleAction` as MessageKey)}</a>
              <TextButton tone="muted" className="px-0" onClick={() => setDismissed(true)}>{t(`${p}.staleDismiss` as MessageKey)}</TextButton>
            </div>
          </div>
        )}
        {rows.length === 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">{t(`${p}.empty` as MessageKey)}</p>
            <a href="#garmin-import-title" className="inline-flex min-h-10 items-center pointer-coarse:min-h-11 text-sm font-semibold text-ink underline">{t(`${p}.emptyAction` as MessageKey)}</a>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((r) => (
              <li key={r.source} className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-ink">{t(`${p}.source.${r.source}` as MessageKey)}</span>
                {importCounts(r).length > 0 ? (
                  <>
                    <span className="text-sm text-muted">{t(`${p}.last` as MessageKey, { date: formatDayLabel(warsawLocalDate(r.lastImportAt), "dateLong") })}</span>
                    <span className="text-sm text-muted">
                      {importCounts(r).map((c) => t(`${p}.count.${c.id}` as MessageKey, { count: c.count })).join(" · ")}
                    </span>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
