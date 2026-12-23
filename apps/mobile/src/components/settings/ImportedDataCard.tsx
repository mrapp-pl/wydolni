import { useEffect, useState } from "react";
import { View } from "react-native";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { formatDayLabel } from "@wydolni/core/calendar";
import { importCounts, importFreshness, summarizeImportSources, type ImportSourceSummary } from "@wydolni/core/import-sources";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";

const P = "settings.connections.imported";

/**
 * Co skąd zaimportowano: źródło, liczba rekordów i data ostatniego importu, plus spokojna uwaga o starych danych.
 * Tylko własne dane z telefonu (istniejące pole `source`); `refreshKey` zmienia się po zapisie importu.
 */
export function ImportedDataCard({ refreshKey }: { refreshKey: number }) {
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
  }, [refreshKey]);

  if (rows === null) return null;
  const stale = dismissed ? [] : importFreshness(rows, new Date().toISOString()).filter((f) => f.status === "stale");
  return (
    <Card>
      <AppText variant="title">{t(`${P}.title` as MessageKey)}</AppText>
      {stale.length > 0 ? (
        <View accessibilityLiveRegion="polite" style={{ gap: space.sm }}>
          <Notice>
            {stale.map((f) => (
              <AppText key={f.source}>{t(`${P}.stale` as MessageKey, { source: t(`${P}.source.${f.source}` as MessageKey), days: f.daysAgo ?? 0 })}</AppText>
            ))}
          </Notice>
          <Button variant="ghost" label={t(`${P}.staleDismiss` as MessageKey)} onPress={() => setDismissed(true)} />
        </View>
      ) : null}
      {rows.length === 0 ? (
        <AppText tone="muted">{t(`${P}.empty` as MessageKey)}</AppText>
      ) : (
        rows.map((r) => (
          <View key={r.source} style={{ gap: space.xs }}>
            <AppText variant="label">{t(`${P}.source.${r.source}` as MessageKey)}</AppText>
            {importCounts(r).length > 0 ? <AppText tone="muted">{t(`${P}.last` as MessageKey, { date: formatDayLabel(warsawLocalDate(r.lastImportAt), "dateLong") })}</AppText> : null}
            <AppText tone="muted">
              {importCounts(r).map((c) => t(`${P}.count.${c.id}` as MessageKey, { count: c.count })).join(" · ")}
            </AppText>
          </View>
        ))
      )}
    </Card>
  );
}
