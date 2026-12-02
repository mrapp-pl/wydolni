"use client";

import { useState } from "react";
import { decodeUtf8 } from "@wydolni/core/activity-import";
import { courseProfile, parseCourseGpx, type CourseProfile } from "@wydolni/core/course";
import { effortPacingPlan, type SplitPolicy } from "@wydolni/core/race-plan";
import { formatDistance } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { CalcField, Segmented, clockValue } from "./fields";
import { ResultEmpty, ResultNote, ResultTable } from "./results";

const MAX_GPX_MB = 10;
const POLICIES: readonly SplitPolicy[] = ["even-effort", "bank", "negative-split"];
const POLICY_LABEL: Record<SplitPolicy, MessageKey> = {
  "even-effort": "calc.routePacing.policyEven",
  bank: "calc.routePacing.policyBank",
  "negative-split": "calc.routePacing.policyNegative",
};
const TERRAIN_LABEL = {
  up: "calc.routePacing.terrainUp",
  down: "calc.routePacing.terrainDown",
  flat: "calc.routePacing.terrainFlat",
  rolling: "calc.routePacing.terrainRolling",
} as const;

/** Tempo km po km z równym wysiłkiem na trasie z GPX. GPX czytany tylko w przeglądarce; liczy @wydolni/core. */
export function RoutePacingTool() {
  const [profile, setProfile] = useState<CourseProfile | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [goal, setGoal] = useState("");
  const [policy, setPolicy] = useState<SplitPolicy>("even-effort");

  async function load(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (file.size > MAX_GPX_MB * 1024 * 1024) {
      setProfile(null);
      setError("calc.routePacing.errorTooBig");
      return;
    }
    try {
      const track = parseCourseGpx(decodeUtf8(new Uint8Array(await file.arrayBuffer())));
      const next = courseProfile(track);
      setProfile(next);
      if (!next) setError("calc.routePacing.errorNoElevation");
    } catch {
      setProfile(null);
      setError("calc.routePacing.errorFile");
    }
  }

  const goalS = clockValue(goal);
  const plan = profile && goalS !== null ? effortPacingPlan(profile, goalS, policy) : null;
  const paces = plan ? plan.rows.map((r) => r.paceSecPerKm) : [];

  return (
    <div className="print-area flex flex-col gap-6">
      <div className="grid max-w-xl gap-3 sm:grid-cols-2 print:hidden">
        <label className="flex min-w-0 flex-col gap-1 text-md font-semibold text-ink">
          {t("calc.routePacing.file")}
          <input
            type="file"
            accept=".gpx,application/gpx+xml,text/xml,application/xml"
            className="min-h-11 w-full min-w-0 max-w-full text-md font-normal text-ink"
            aria-describedby="route-pacing-file-hint"
            onChange={(e) => void load(e.target.files?.[0])}
          />
          <span id="route-pacing-file-hint" className="text-sm font-normal text-muted">
            {t("calc.routePacing.fileHint")}
          </span>
        </label>
        <CalcField
          label={t("calc.routePacing.goal")}
          value={goal}
          onChange={setGoal}
          placeholder={t("calc.routePacing.goalHint")}
          error={t("calc.routePacing.goalError")}
          valid={goalS !== null}
        />
      </div>
      <div className="print:hidden">
        <Segmented
          label={t("calc.routePacing.policy")}
          value={policy}
          onChange={setPolicy}
          options={POLICIES.map((p) => ({ value: p, label: t(POLICY_LABEL[p]) }))}
        />
      </div>
      {error ? (
        <p role="alert" className="text-md text-bad">
          {t(error)}
        </p>
      ) : null}
      {plan && profile ? (
        <div className="flex max-w-xl flex-col gap-3">
          <ResultNote>
            {t("calc.routePacing.summary", {
              km: String(Math.round(profile.distanceM / 10) / 100).replace(".", ","),
              gain: String(Math.round(profile.gainM)),
              fast: formatPace(Math.min(...paces)),
              slow: formatPace(Math.max(...paces)),
              time: formatDuration(plan.targetS),
            })}
          </ResultNote>
          <ResultTable
            label={t("calc.routePacing.tableLabel")}
            columns={[
              { label: t("calc.routePacing.colKm") },
              { label: t("calc.routePacing.colPace"), numeric: true },
              { label: t("calc.routePacing.colTime"), numeric: true },
              { label: t("calc.routePacing.colTerrain"), wideOnly: true },
            ]}
            rows={plan.rows.map((r) => [
              formatDistance(r.marker, 1),
              formatPace(r.paceSecPerKm),
              formatDuration(r.cumulativeS),
              r.terrain ? t(TERRAIN_LABEL[r.terrain]) : "",
            ])}
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-11 items-center self-start text-md font-semibold text-accent underline print:hidden"
          >
            {t("calc.routePacing.print")}
          </button>
        </div>
      ) : (
        <ResultEmpty text={t("calc.routePacing.empty")} />
      )}
    </div>
  );
}
