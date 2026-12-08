// "Compare with another run" on the phone activity detail (#1870): same core functions and wording as the web card
// (`sortBySimilarity`, `compareSamples`, `compareHeadline`). Own runs only: hidden for Strava rows, without a recording
// and when there is no other run. Description only — no "better"/"worse". Each kilometre is one wrapping text line,
// so it stays readable at large font sizes and works with a screen reader.

import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { compareHeadline, compareSamples, sortBySimilarity, type CompareError, type CompareResult } from "@wydolni/core/activity-compare";
import { isRunLike, type ActivitySample, type ActivitySport } from "@wydolni/core/activity-model";
import { formatSignedDuration } from "@wydolni/core/time";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Chips } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { activityTitle, formatDecimal, formatDuration, formatPace, shortDate } from "./format";

/** Most similar runs offered as choices (closest distance first). */
const MAX_CHOICES = 5;

const ERROR_KEYS = {
  same: "journal.compare.errSame",
  "no-splits": "journal.compare.errNoSplits",
  "no-common-distance": "journal.compare.errNoCommon",
} as const satisfies Record<CompareError, MessageKey>;

type Loaded = { id: string; result: CompareResult } | { id: string; error: true };

export function CompareRunCard({
  repo,
  activity,
  samples,
}: {
  repo: Pick<ActivitiesRepo, "list" | "getStream">;
  activity: ActivityRow;
  samples: readonly ActivitySample[] | undefined;
}) {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [otherId, setOtherId] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const enabled = Boolean(samples?.length) && activity.source !== "strava";

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void repo
      .list()
      .then((all) => {
        if (alive) setRows(all.filter((r) => r.source !== "strava" && isRunLike(r.sport as ActivitySport) && r.id !== activity.id));
      })
      .catch(() => {
        // No card on a read error: the rest of the screen stays usable.
      });
    return () => {
      alive = false;
    };
  }, [repo, activity.id, enabled]);

  const candidates = useMemo(() => sortBySimilarity(activity, rows).slice(0, MAX_CHOICES), [activity, rows]);

  useEffect(() => {
    if (!otherId || !samples) return;
    let alive = true;
    void repo.getStream(otherId).then(
      (stream) => {
        if (!alive) return;
        setLoaded({ id: otherId, result: compareSamples({ id: activity.id, samples }, { id: otherId, samples: stream?.samples ?? [] }) });
      },
      () => alive && setLoaded({ id: otherId, error: true }),
    );
    return () => {
      alive = false;
    };
  }, [repo, activity.id, otherId, samples]);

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

  const options = [
    { value: "", label: t("journal.compare.none") },
    ...candidates.map((c) => ({
      value: c.id,
      label: `${shortDate(c.local_date)} · ${activityTitle(c)}${c.distance_m ? ` · ${formatDecimal(c.distance_m / 1000, 1)} km` : ""}`,
    })),
  ];

  return (
    <Card testID="compare-run-card">
      <View style={{ gap: space.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {t("journal.compare.title")}
        </AppText>
        <AppText variant="caption" tone="muted">
          {t("journal.compare.note")}
        </AppText>
      </View>
      <Chips label={t("journal.compare.pick")} options={options} value={otherId} onChange={setOtherId} />
      <View accessibilityLiveRegion="polite" style={{ gap: space.sm }}>
        {current && "error" in current ? <AppText tone="muted">{t("journal.compare.errLoad")}</AppText> : null}
        {result && !result.ok ? <AppText tone="muted">{t(ERROR_KEYS[result.error])}</AppText> : null}
        {cmp && summary ? (
          <>
            <AppText>
              {summary}. <AppText tone="muted">{t("journal.compare.summaryOver", { km: String(cmp.commonKm) })}</AppText>
            </AppText>
            {cmp.rows.map((r) => (
              <AppText key={r.km} variant="number" accessibilityLabel={`${r.km} km: ${t("journal.compare.thisRun")} ${formatPace(r.paceA)}, ${t("journal.compare.otherRun")} ${formatPace(r.paceB)}, ${t("journal.compare.diff")} ${formatSignedDuration(r.paceDiffSPerKm)}`}>
                {`${r.km} km · ${formatPace(r.paceA)} / ${formatPace(r.paceB)} · ${formatSignedDuration(r.paceDiffSPerKm)}`}
              </AppText>
            ))}
          </>
        ) : null}
      </View>
    </Card>
  );
}
