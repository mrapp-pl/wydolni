"use client";

import { useMemo, useState } from "react";
import { duplicatePairKey, findLikelyDuplicates, type DuplicatePair } from "@wydolni/core/activity-duplicates";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import type { PlanLinks } from "@wydolni/data/plan-link";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/plan/ui";
import { activityTitle, durationText, kmText, shortDate } from "./format";

const dismissKey = (key: string) => `wydolni:dup-kept-both:${key}`;

function isDismissed(key: string): boolean {
  try {
    return window.localStorage.getItem(dismissKey(key)) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed(key: string) {
  try {
    window.localStorage.setItem(dismissKey(key), "1");
  } catch {
    // no storage: the pair is shown again on the next visit
  }
}

/**
 * Likely duplicates among saved activities (same run from two sources). Default is to keep both; a workout is removed
 * only after the user explicitly picks which one to keep. Detection is `findLikelyDuplicates` in core.
 */
export function DuplicatesCard({ repo, links, rows, onChanged }: { repo: Pick<ActivitiesRepo, "remove">; links?: Pick<PlanLinks, "handOver">; rows: readonly ActivityRow[]; onChanged: () => void }) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const pairs = useMemo(() => {
    const byId = new Map(rows.map((r) => [r.id, r]));
    return findLikelyDuplicates(rows.map((r) => ({ id: r.id, startedAt: r.started_at, distanceM: r.distance_m })))
      .filter((p) => !hidden.has(duplicatePairKey(p)) && !isDismissed(duplicatePairKey(p)))
      .map((p) => ({ pair: p, a: byId.get(p.a.id)!, b: byId.get(p.b.id)! }));
  }, [rows, hidden]);

  if (pairs.length === 0) return null;

  async function keepOnly(pair: DuplicatePair, drop: ActivityRow, keep: ActivityRow) {
    setFailed(false);
    try {
      await repo.remove(drop.id);
      await links?.handOver(drop, keep).catch(() => undefined);
      setHidden((h) => new Set(h).add(duplicatePairKey(pair)));
      onChanged();
    } catch {
      setFailed(true);
    }
  }

  function keepBoth(pair: DuplicatePair) {
    rememberDismissed(duplicatePairKey(pair));
    setHidden((h) => new Set(h).add(duplicatePairKey(pair)));
  }

  const line = (r: ActivityRow) =>
    [shortDate(r.local_date), activityTitle(r), kmText(r.distance_m) ? `${kmText(r.distance_m)} ${t("journal.unitSuffix.km")}` : null, durationText(r.duration_s)].filter(Boolean).join(" · ");

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="dup-title">
      <div className="flex flex-col gap-1">
        <div id="dup-title">
          <SectionTitle>{t("journal.duplicates.title")}</SectionTitle>
        </div>
        <p className="max-w-prose text-sm text-muted">{t("journal.duplicates.lead")}</p>
      </div>
      {failed ? <Notice tone="bad">{t("journal.duplicates.failed")}</Notice> : null}
      <ul className="flex flex-col divide-y divide-line">
        {pairs.map(({ pair, a, b }) => (
          <li key={duplicatePairKey(pair)} className="flex flex-col gap-2 py-3">
            {[a, b].map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-ink">{line(r)}</span>
                <Button variant="secondary" size="sm" onClick={() => void keepOnly(pair, r === a ? b : a, r)}>
                  {t("journal.duplicates.keepThis")}
                </Button>
              </div>
            ))}
            <div>
              <Button variant="ghost" size="sm" onClick={() => keepBoth(pair)}>
                {t("journal.duplicates.keepBoth")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
