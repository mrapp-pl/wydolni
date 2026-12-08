"use client";

import { useEffect, useMemo, useState } from "react";
import { compareHeadline, compareSamples, sortBySimilarity, type CompareError, type CompareResult } from "@wydolni/core/activity-compare";
import { formatKm } from "@wydolni/core/plan-week";
import { isRunLike, type ActivitySport } from "@wydolni/core/activity-model";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SectionTitle } from "@/components/plan/ui";
import { SelectField } from "./controls";
import { activityTitle, formatDuration, formatPace, longDate } from "./format";

const signedSeconds = (s: number) => (s === 0 ? "0:00" : `${s < 0 ? "−" : "+"}${formatDuration(Math.abs(s))}`);

const COMPARE_ERROR_KEYS = {
  same: "journal.compare.errSame",
  "no-splits": "journal.compare.errNoSplits",
  "no-common-distance": "journal.compare.errNoCommon",
} as const satisfies Record<CompareError, MessageKey>;

type Loaded = { id: string; result: CompareResult } | { id: string; error: true };

/** Option text of the picker: date · title, plus the distance (shared km format, translated unit) when known. */
export function compareOptionLabel(c: { local_date: string; started_at: string; title: string | null; sport: string; distance_m: number | null }): string {
  const date = longDate(c.local_date, c.started_at);
  const title = activityTitle(c);
  return c.distance_m ? t("journal.compare.optionWithKm", { date, title, km: formatKm(c.distance_m / 1000) }) : t("journal.compare.option", { date, title });
}

/**
 * "Compare with…" on the activity detail: pick another own run (closest distance first) and see the common full
 * kilometres side by side. Strava rows are left out (not used for own analyses). Description only, no advice.
 */
export function CompareCard({ repo, activity, samplesPresent }: { repo: Pick<ActivitiesRepo, "list" | "getStream">; activity: ActivityRow; samplesPresent: boolean }) {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [otherId, setOtherId] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const enabled = samplesPresent && activity.source !== "strava";

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    repo.list().then(
      (all) => {
        if (alive) setRows(all.filter((r) => r.source !== "strava" && isRunLike(r.sport as ActivitySport) && r.id !== activity.id));
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [repo, activity.id, enabled]);

  const candidates = useMemo(() => sortBySimilarity(activity, rows).slice(0, 30), [activity, rows]);

  useEffect(() => {
    if (!otherId) return;
    let alive = true;
    Promise.all([repo.getStream(activity.id), repo.getStream(otherId)]).then(
      ([sa, sb]) => {
        if (!alive) return;
        if (!sa?.samples.length || !sb?.samples.length) return setLoaded({ id: otherId, result: { ok: false, error: "no-splits" } });
        setLoaded({ id: otherId, result: compareSamples({ id: activity.id, samples: sa.samples }, { id: otherId, samples: sb.samples }) });
      },
      () => alive && setLoaded({ id: otherId, error: true }),
    );
    return () => {
      alive = false;
    };
  }, [repo, activity.id, otherId]);

  if (!enabled || candidates.length === 0) return null;
  const current = loaded && loaded.id === otherId ? loaded : null;
  const result = current && "result" in current ? current.result : null;
  const cmp = result?.ok ? result.comparison : null;

  const headline = cmp ? compareHeadline(cmp) : null;
  const summary = headline
    ? [
        headline.pace.kind === "same"
          ? t("journal.compare.summarySame")
          : t(headline.pace.kind === "faster" ? "journal.compare.summaryFaster" : "journal.compare.summarySlower", { diff: formatDuration(headline.pace.seconds) }),
        headline.hr === null
          ? null
          : headline.hr.kind === "same"
            ? t("journal.compare.summaryHrSame")
            : t(headline.hr.kind === "lower" ? "journal.compare.summaryHrLower" : "journal.compare.summaryHrHigher", { n: String(headline.hr.bpm) }),
      ]
        .filter(Boolean)
        .join(", ")
    : null;

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="compare-title">
      <div id="compare-title">
        <SectionTitle>{t("journal.compare.title")}</SectionTitle>
      </div>
      <p className="text-sm text-muted">{t("journal.compare.note")}</p>
      <SelectField label={t("journal.compare.pick")} value={otherId} onChange={(e) => setOtherId(e.currentTarget.value)}>
        <option value="">{t("journal.compare.none")}</option>
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {compareOptionLabel(c)}
          </option>
        ))}
      </SelectField>
      <div aria-live="polite" className="flex flex-col gap-3">
        {current && "error" in current ? <p className="text-sm text-muted">{t("journal.compare.errLoad")}</p> : null}
        {result && !result.ok ? <p className="text-sm text-muted">{t(COMPARE_ERROR_KEYS[result.error])}</p> : null}
        {cmp && summary ? (
          <>
            <p className="text-md text-ink">
              {summary}. <span className="text-muted">{t("journal.compare.summaryOver", { km: String(cmp.commonKm) })}</span>
            </p>
            <ScrollRegion label={t("journal.compare.title")} className="-mx-4 px-4 sm:mx-0 sm:px-0">
              <table className="w-full font-numeric text-md">
                <caption className="sr-only">{t("journal.compare.title")}</caption>
                <thead>
                  <tr className="border-b border-line text-left text-sm text-muted">
                    <th scope="col" className="py-2 font-medium">{t("journal.compare.km")}</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.compare.thisRun")}</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.compare.otherRun")}</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.compare.diff")}</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.compare.hr")}</th>
                  </tr>
                </thead>
                <tbody>
                  {cmp.rows.map((r) => (
                    <tr key={r.km} className="even:bg-zebra">
                      <th scope="row" className="py-2 pl-1 text-left font-medium text-ink">{r.km}</th>
                      <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatPace(r.paceA)}</td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatPace(r.paceB)}</td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{signedSeconds(r.paceDiffSPerKm)}</td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{r.hrDiff === null ? "–" : r.hrDiff > 0 ? `+${r.hrDiff}` : r.hrDiff < 0 ? `−${-r.hrDiff}` : "0"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </>
        ) : null}
      </div>
    </Card>
  );
}
