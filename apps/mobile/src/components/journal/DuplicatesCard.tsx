import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { duplicatePairKey, findLikelyDuplicates, type DuplicatePair } from "@wydolni/core/activity-duplicates";
import type { ActivityRow } from "@wydolni/data/activities";
import { loadKeptBothPairs, rememberKeptBothPair } from "@wydolni/data/duplicate-choices";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { store } from "@/lib/data";
import { useAppTheme } from "@/theme";
import { activityTitle, durationText, kmText, shortDate } from "./format";

/**
 * Likely duplicates among saved activities (the same run from a watch file and an export). Default is to keep both;
 * a workout is removed only after the user picks which one to keep (the screen hides it at once and offers „Cofnij”). Detection is
 * `findLikelyDuplicates` in core; "keep both" is remembered so the pair is not offered again.
 */
export function DuplicatesCard({ rows, onKeepOnly }: { rows: readonly ActivityRow[]; onKeepOnly: (drop: ActivityRow) => void }) {
  const { c } = useAppTheme();
  const [keptBoth, setKeptBoth] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let alive = true;
    void loadKeptBothPairs(store).then((kept) => {
      if (alive) setKeptBoth((now) => new Set([...kept, ...now]));
    });
    return () => {
      alive = false;
    };
  }, []);

  const pairs = useMemo(() => {
    const byId = new Map(rows.map((r) => [r.id, r]));
    return findLikelyDuplicates(
      rows.map((r) => ({ id: r.id, startedAt: r.started_at, distanceM: r.distance_m })),
    )
      .filter((p) => !keptBoth.has(duplicatePairKey(p)))
      .map((p) => ({ pair: p, a: byId.get(p.a.id), b: byId.get(p.b.id) }))
      .flatMap(({ pair, a, b }) => (a && b ? [{ pair, a, b }] : []));
  }, [rows, keptBoth]);

  if (pairs.length === 0) return null;

  function keepBoth(pair: DuplicatePair) {
    const key = duplicatePairKey(pair);
    setKeptBoth((now) => new Set(now).add(key));
    void rememberKeptBothPair(store, key);
  }

  const line = (r: ActivityRow) =>
    [shortDate(r.local_date), activityTitle(r), kmText(r.distance_m) ? `${kmText(r.distance_m)} ${t("journal.unitSuffix.km")}` : null, durationText(r.duration_s)].filter(Boolean).join(" · ");

  return (
    <Card>
      <AppText variant="label" accessibilityRole="header">
        {t("journal.duplicates.title")}
      </AppText>
      <AppText variant="caption" tone="muted">
        {t("journal.duplicates.lead")}
      </AppText>
      {pairs.map(({ pair, a, b }, i) => (
        <View
          key={duplicatePairKey(pair)}
          style={[{ gap: space.sm, paddingTop: space.sm }, i ? { borderTopWidth: borderWidth.hairline, borderTopColor: c.line } : null]}
        >
          {[a, b].map((r) => (
            <View key={r.id} style={{ gap: space.xs }}>
              <AppText>{line(r)}</AppText>
              <Button
                label={t("journal.duplicates.keepThis")}
                variant="secondary"
                onPress={() => onKeepOnly(r === a ? b : a)}
                accessibilityLabel={`${t("journal.duplicates.keepThis")}: ${line(r)}`}
              />
            </View>
          ))}
          <Button label={t("journal.duplicates.keepBoth")} variant="ghost" onPress={() => keepBoth(pair)} />
        </View>
      ))}
    </Card>
  );
}
